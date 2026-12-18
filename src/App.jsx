import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Archive, Bell, BookOpen, ChevronDown, CodeXml, FileText, Home, LogOut, Menu, Megaphone, Network, Pencil, Settings, Shield, UserRound, X } from 'lucide-react'
import FormPanel from './components/FormPanel'
import DocumentPreview from './components/DocumentPreview'
import RiceBadge from './components/RiceBadge'
import PersonAvatar from './components/PersonAvatar'
import DashboardSearch from './components/DashboardSearch'
import SplashScreen from './components/SplashScreen'
import HomeScreen from './components/HomeScreen'
import ArchivePanel from './components/ArchivePanel'
import Toast from './components/Toast'
import { deleteCaseFile, fromApiCaseFile, listCaseFiles, saveCaseFile, toApiCaseFile, updateCaseFileRecord } from './lib/caseFilesApi'
import { fileToDataUrl, formatTurkeyDateTime, generateCaseId, nowParts, uid } from './lib/helpers'
import { DOC_TYPES, STATUS_OPTIONS } from './constants'
import LoginScreen from './components/LoginScreen'
import { changeOwnPassword, createUser, deleteUser, listUsers } from './lib/usersApi'
import SchemaPanel from './components/SchemaPanel'
import { addRosterMember, deleteRosterMember, getSchema, updateRosterMember } from './lib/schemaApi'
import ProfilePanel from './components/ProfilePanel'
import AdminPanel from './components/AdminPanel'
import HandbookPanel from './components/HandbookPanel'
import CodesPanel from './components/CodesPanel'
import NotificationsPanel from './components/NotificationsPanel'
import HeaderSettingsPanel from './components/HeaderSettingsPanel'
import { normalizeThemeName, readPresetTheme, readSavedThemes, readThemeColorMode, readThemeColors, saveNamedThemes, saveThemeColors, themeColorStyle, withThemeColor } from './lib/themeColors'
import AnnouncementComposer from './components/AnnouncementComposer'
import { createAnnouncement, deleteComment, listAnnouncements } from './lib/commentsApi'
import { apiRequest, setApiToken } from './lib/api'

function createInitialForm() {
  const { date, time } = nowParts()
  return { docType: DOC_TYPES[0].value, caseId: generateCaseId(), date, time, officerName: '', badgeNumber: '', suspects: '', sectionTitle: '', narrative: '', charges: '', status: STATUS_OPTIONS[0].value }
}

const compactMentionName = (value) => String(value || '').replace(/[^\p{L}\p{N}_]/gu, '')

const navigation = [
  ['home', Home, 'Ana sayfa'],
  ['create', FileText, 'Dosya oluşturma'],
  ['archive', Archive, 'Arşiv'],
  ['schema', Network, 'Şema'],
  ['codes', CodeXml, 'Kodlar'],
  ['handbook', BookOpen, 'El kitapçığı'],
]

export default function App() {
  const initial = useMemo(createInitialForm, [])
  const [form, setForm] = useState(initial), [evidence, setEvidence] = useState([]), [view, setView] = useState('home')
  const [splashLeaving, setSplashLeaving] = useState(false), [showSplash, setShowSplash] = useState(true)
  const [busy, setBusy] = useState(false), [saving, setSaving] = useState(false), [archive, setArchive] = useState([])
  const [archiveLoading, setArchiveLoading] = useState(false), [archiveError, setArchiveError] = useState(''), [deletingId, setDeletingId] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [editingProfileId, setEditingProfileId] = useState(null)
  const [inspectedFile, setInspectedFile] = useState(null)
  const [toast, setToast] = useState(''), [clearAfterSave, setClearAfterSave] = useState(false)
  const previewRef = useRef(null)
  const [user, setUser] = useState(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [users, setUsers] = useState([])
  const [schema, setSchema] = useState(null)
  const [schemaLoading, setSchemaLoading] = useState(false)
  const [schemaError, setSchemaError] = useState('')
  const [profileTargetId, setProfileTargetId] = useState(null)
  const [profileTargetName, setProfileTargetName] = useState('')
  const [headerPanel, setHeaderPanel] = useState(null)
  const [announcementOpen, setAnnouncementOpen] = useState(false)
  const headerActionsRef = useRef(null)
  const mobileMenuToggleRef = useRef(null)
  const sidebarRef = useRef(null)
  useEffect(() => {
    if (headerPanel !== 'navigation') return
    const sidebar = sidebarRef.current
    const mobile = window.matchMedia('(max-width: 760px)')
    const closeOnDesktop = () => { if (!mobile.matches) setHeaderPanel(null) }
    const loopFocus = (event) => {
      if (event.key !== 'Tab') return
      const controls = sidebar.querySelectorAll('button:not(:disabled)')
      const edge = event.shiftKey ? controls[0] : controls[controls.length - 1]
      if (document.activeElement !== edge) return
      event.preventDefault()
      const next = event.shiftKey ? controls[controls.length - 1] : controls[0]
      next.focus()
    }
    const focusFrame = window.requestAnimationFrame(() => sidebar.querySelector('.sidebar-close').focus())
    sidebar.addEventListener('keydown', loopFocus)
    mobile.addEventListener('change', closeOnDesktop)
    return () => {
      window.cancelAnimationFrame(focusFrame)
      sidebar.removeEventListener('keydown', loopFocus)
      mobile.removeEventListener('change', closeOnDesktop)
    }
  }, [headerPanel])
  const [announcements, setAnnouncements] = useState([])
  const [theme, setTheme] = useState(readPresetTheme)
  const [themeColors, setThemeColors] = useState(readThemeColors)
  const [colorMode, setColorMode] = useState(readThemeColorMode)
  const [savedThemes, setSavedThemes] = useState(readSavedThemes)
  const [themePreview, setThemePreview] = useState(null)
  const activeSavedTheme = savedThemes.find((item) => colorMode === `saved:${item.id}`)
  const [seenApprovals, setSeenApprovals] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`pd-seen-approvals-${sessionStorage.getItem('pd-user-id')}`) || '[]') } catch { return [] }
  })
  const [notificationSeenAt, setNotificationSeenAt] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`pd-notification-seen-${sessionStorage.getItem('pd-user-id')}`) || '{}') } catch { return {} }
  })
  const currentRosterEntry = schema?.roster?.find((item) => item.user_name?.trim().toLocaleLowerCase('tr-TR') === `${user?.firstName || ''} ${user?.lastName || ''}`.trim().toLocaleLowerCase('tr-TR'))
  const currentRank = currentRosterEntry?.rank || ''
  const canEditCaseFiles = user?.role === 'admin' || ['Dedektif', 'Kıdemli Dedektif'].includes(currentRank) || ['Polis Şefi', 'Polis Şefi Yardımcısı', 'Binbaşı', 'Yüzbaşı', 'Kıdemli Teğmen', 'Teğmen'].includes(currentRank)
  const canChangeCaseFileStatus = user?.role === 'admin' || ['Polis Şefi', 'Polis Şefi Yardımcısı', 'Binbaşı', 'Yüzbaşı', 'Kıdemli Teğmen', 'Teğmen'].includes(currentRank)
  const canApproveCaseFiles = canChangeCaseFileStatus
  const canSendAnnouncements = user?.role === 'admin' || ['Çavuş', 'Çavuş (Dedektif)', 'Dedektif', 'Kıdemli Çavuş', 'Kıdemli Dedektif', 'Teğmen', 'Kıdemli Teğmen', 'Yüzbaşı', 'Binbaşı', 'Polis Şefi Yardımcısı', 'Polis Şefi'].includes(currentRank)
  const canEditInspectedFile = canEditCaseFiles || String(inspectedFile?.profil_id) === String(user?.id)

  useEffect(() => {
    let active = true
    const sessionId = sessionStorage.getItem('pd-user-id')
    if (!localStorage.getItem('wybe-token')) return () => { active = false }
    listUsers().then((users) => {
      if (!active) return
      setUsers(users)
      const sessionUser = users.find((item) => String(item.id) === sessionId)
      if (sessionUser) setUser(sessionUser)
      else sessionStorage.removeItem('pd-user-id')
    }).catch(() => { if (active) { setApiToken(''); sessionStorage.removeItem('pd-user-id') } })
    return () => { active = false }
  }, [])

  const login = async ({ firstName, lastName, password }) => {
    setAuthBusy(true); setAuthError('')
    try {
      const result = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ firstName, lastName, password }) })
      const match = result.user
      setApiToken(result.token)
      setUsers(await listUsers())
      try {
        setSeenApprovals(JSON.parse(localStorage.getItem(`pd-seen-approvals-${match.id}`) || '[]'))
        setNotificationSeenAt(JSON.parse(localStorage.getItem(`pd-notification-seen-${match.id}`) || '{}'))
      } catch { setSeenApprovals([]); setNotificationSeenAt({}) }
      sessionStorage.setItem('pd-user-id', match.id); setUser(match)
    } catch (error) { setAuthError(`Giriş yapılamadı: ${error.message}`) }
    finally { setAuthBusy(false) }
  }


  useEffect(() => { const a = setTimeout(() => setSplashLeaving(true), 1600), b = setTimeout(() => setShowSplash(false), 2150); return () => { clearTimeout(a); clearTimeout(b) } }, [])
  useEffect(() => { if (!toast) return undefined; const timer = setTimeout(() => setToast(''), 3500); return () => clearTimeout(timer) }, [toast])
  useEffect(() => { saveThemeColors(themeColors, colorMode) }, [themeColors, colorMode])
  useEffect(() => { saveNamedThemes(savedThemes) }, [savedThemes])
  useEffect(() => {
    const closeHeaderPopovers = (event) => {
      if (!headerActionsRef.current?.contains(event.target) && !mobileMenuToggleRef.current?.contains(event.target)) {
        setHeaderPanel((current) => current === 'navigation' ? current : null)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (sidebarRef.current?.classList.contains('sidebar-open')) mobileMenuToggleRef.current?.focus()
      setHeaderPanel(null)
    }
    document.addEventListener('pointerdown', closeHeaderPopovers)
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('pointerdown', closeHeaderPopovers); document.removeEventListener('keydown', closeOnEscape) }
  }, [])
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const loadArchive = async () => { setArchiveLoading(true); setArchiveError(''); try { const files = await listCaseFiles(); setArchive(files); return files } catch (error) { setArchiveError(`Arşiv yüklenemedi: ${error.message}`); return [] } finally { setArchiveLoading(false) } }
  useEffect(() => {
    if (!user) return undefined
    const refreshQuietly = () => {
      if (document.visibilityState !== 'visible') return
      Promise.all([listCaseFiles(), listAnnouncements()]).then(([files, posts]) => { setArchive(files); setAnnouncements(posts) }).catch(() => {})
    }
    const timer = window.setInterval(refreshQuietly, 5000)
    window.addEventListener('focus', refreshQuietly)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshQuietly) }
  }, [user?.id])
  const loadSchema = async () => { setSchemaLoading(true); setSchemaError(''); try { const [nextSchema, nextUsers] = await Promise.all([getSchema(), listUsers()]); setSchema(nextSchema); setUsers(nextUsers); return nextSchema } catch (error) { setSchemaError(`Şema yüklenemedi: ${error.message}`); return null } finally { setSchemaLoading(false) } }
  useEffect(() => { if (user?.id && !schema) loadSchema() }, [user?.id])
  useEffect(() => { if (user?.id) loadArchive() }, [user?.id])
  useEffect(() => {
    if (!user?.id) return
    let active = true
    listAnnouncements().then((items) => { if (active) setAnnouncements(items) }).catch(() => {})
    return () => { active = false }
  }, [user?.id])
  const notifications = useMemo(() => {
    const items = announcements.map((post) => {
      let mentions = Array.isArray(post.mentions) ? post.mentions : []
      if (!mentions.length && typeof post.mentions === 'string') {
        try { const parsed = JSON.parse(post.mentions); if (Array.isArray(parsed)) mentions = parsed } catch {}
      }
      if (!mentions.length && schema?.roster) mentions = schema.roster.flatMap((member) => {
        const displayName = String(member.user_name || '').trim()
        const tag = compactMentionName(displayName)
        if (!tag || !(post.comment || '').includes(`@${tag}`)) return []
        const target = users.find((entry) => `${entry.firstName || ''} ${entry.lastName || ''}`.trim().toLocaleLowerCase('tr-TR') === displayName.toLocaleLowerCase('tr-TR'))
        return [{ tag, displayName, userId: target?.id ?? `roster-${member.id}` }]
      })
      return { id: `announcement-${post.id}`, postId: post.id, authorId: String(post.author_id || ''), canDelete: user?.role === 'admin' || String(post.author_id) === String(user?.id), type: 'announcement', text: post.comment || '', file: null, mentions, authorName: post.author_name, at: post.created_at }
    })
    for (const file of archive) {
      const history = Array.isArray(file.activityHistory) ? file.activityHistory : []
      history.forEach((entry, index) => {
        const isOwner = String(file.profil_id) === String(user?.id)
        if (canApproveCaseFiles && !isOwner && entry.type === 'created') items.push({ id: `new-file-${file.id}`, type: 'pending', file, text: `Yeni dosya oluşturuldu: ${file.caseId || file.title || 'Dosya'}`, at: entry.at || file.createdAt })
        if (isOwner && entry.type === 'approved' && String(entry.actorId) !== String(user?.id)) items.push({ id: `approved-${file.id}-${index}`, type: 'approved', file, text: `Dosyanız onaylandı: ${file.caseId || 'Dosya'}`, at: entry.at })
        if (isOwner && entry.type === 'rejected' && String(entry.actorId) !== String(user?.id)) items.push({ id: `rejected-${file.id}-${index}`, type: 'rejected', file, text: `Dosyanız reddedildi: ${file.caseId || 'Dosya'}`, at: entry.at })
        if (isOwner && entry.type === 'issue_reported' && String(entry.actorId) !== String(user?.id)) items.push({ id: `issue-${file.id}-${index}`, type: 'issue', file, text: `${file.caseId || 'Dosya'} için sorun bildirildi`, at: entry.at })
        const pairedAction = index > 0 && history[index - 1].at === entry.at && ['approved', 'rejected', 'issue_reported'].includes(history[index - 1].type)
        if (isOwner && entry.type === 'status_changed' && !pairedAction && String(entry.actorId) !== String(user?.id)) items.push({ id: `status-${file.id}-${index}`, type: 'issue', file, text: `${file.caseId || 'Dosya'} durumu değiştirildi`, at: entry.at })
      })
    }
    const now = Date.now()
    return items.filter((item) => !notificationSeenAt[item.id] || now - notificationSeenAt[item.id] < 60 * 60 * 1000).sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).map((item) => ({ ...item, readAt: notificationSeenAt[item.id] || null }))
  }, [announcements, archive, canApproveCaseFiles, notificationSeenAt, schema?.roster, users, user?.id])
  const unreadNotificationCount = notifications.reduce((count, item) => count + (item.readAt ? 0 : 1), 0)
  const approvedAnnouncementCount = archive.filter((file) => file.amirApproval && !file.rejected && !seenApprovals.includes(String(file.id))).length
  const navigate = async (next) => {
    if (headerPanel === 'navigation') mobileMenuToggleRef.current?.focus()
    setHeaderPanel(null)
    setView(next)
    if (next === 'archive') {
      const files = await loadArchive()
      const ids = files.filter((file) => file.amirApproval && !file.rejected).map((file) => String(file.id))
      const seen = [...new Set([...seenApprovals, ...ids])]
      setSeenApprovals(seen)
      localStorage.setItem(`pd-seen-approvals-${user.id}`, JSON.stringify(seen))
    }
    if (next === 'profile') { setProfileTargetId(String(user?.id || '')); setProfileTargetName(''); window.scrollTo(0, 0) }
    let currentSchema = schema
    if ((next === 'schema' || next === 'profile' || next === 'create' || next === 'archive') && !currentSchema) currentSchema = await loadSchema()
    if (next === 'create') {
      // Arşivden açılmış bir kayıttan yeni dosyaya geçerken kayıtlı içeriği
      // taslağa taşımayın. Aynı ekrandaki taslak gezinti boyunca korunur.
      if (editingId) {
        startNewFile()
        return
      }
      const name = `${user?.firstName || ''} ${user?.lastName || ''}`.trim()
      const entry = currentSchema?.roster?.find((item) => item.user_name?.trim().toLocaleLowerCase('tr-TR') === name.toLocaleLowerCase('tr-TR'))
      setEditingId(null); setEditingProfileId(null)
      setForm((current) => ({ ...current, officerName: name, badgeNumber: entry?.badge_number || '', status: user?.role === 'admin' ? current.status : 'ONAY BEKLİYOR' }))
    }
  }
  const openProfile = (userId, name = '') => {
    setProfileTargetId(String(userId))
    setProfileTargetName(name)
    setHeaderPanel(null)
    setView('profile')
    window.scrollTo(0, 0)
    if (!schema) loadSchema()
  }
  const changeProfileMedia = async (media) => {
    const userId = user.id
    const updated = await apiRequest('/account/media', {
      method: 'PUT',
      body: JSON.stringify(media),
    })
    setUser((current) => current?.id === userId ? { ...current, ...updated } : current)
    setUsers((current) => current.map((entry) => entry.id === userId ? { ...entry, ...updated } : entry))
  }
  const addSchemaMember = async (member) => { if (user?.role !== 'admin') throw new Error('Bu işlem yalnızca yöneticiler içindir.'); if (!schema) throw new Error('Şema henüz yüklenmedi.'); const updated = await addRosterMember(schema, member); setSchema(updated); setToast('Personel şemaya eklendi.') }
  const removeSchemaMember = async (memberId) => { if (user?.role !== 'admin') throw new Error('Bu işlem yalnızca yöneticiler içindir.'); if (!schema) throw new Error('Şema yüklenmedi.'); const updated = await deleteRosterMember(schema, memberId); setSchema(updated); setToast('Personel şemadan kaldırıldı.') }
  const editSchemaMember = async (memberId, changes) => { if (user?.role !== 'admin') throw new Error('Bu işlem yalnızca yöneticiler içindir.'); if (!schema) throw new Error('Şema yüklenmedi.'); const updated = await updateRosterMember(schema, memberId, changes); setSchema(updated); setToast('Personel bilgileri güncellendi.') }
  const createManagedUser = async ({ firstName, lastName, password }) => { if (user?.role !== 'admin') throw new Error('Bu işlem yalnızca yöneticiler içindir.'); const freshUsers = await listUsers(); if (freshUsers.some((item) => item.firstName?.trim().toLocaleLowerCase('tr-TR') === firstName.trim().toLocaleLowerCase('tr-TR') && item.lastName?.trim().toLocaleLowerCase('tr-TR') === lastName.trim().toLocaleLowerCase('tr-TR'))) throw new Error('Bu ad ve soyadla bir hesap zaten mevcut.'); const created = await createUser({ firstName: firstName.trim(), lastName: lastName.trim(), password, role: 'user' }); setUsers((current) => [...current, created]) }
  const removeManagedUser = async (person) => { if (user?.role !== 'admin') throw new Error('Bu işlem yalnızca yöneticiler içindir.'); if (String(person.id) === String(user.id)) throw new Error('Kendi hesabınızı silemezsiniz.'); await deleteUser(person.id); setUsers((current) => current.filter((item) => String(item.id) !== String(person.id))) }
  const addFiles = async (fileList) => { const images = Array.from(fileList || []).filter((file) => file.type.startsWith('image/')); if (!images.length) return; const items = await Promise.all(images.map(async (file) => ({ id: uid(), src: await fileToDataUrl(file), caption: '', name: file.name }))); setEvidence((previous) => [...previous, ...items]) }
  const startNewFile = () => { setForm({ ...createInitialForm(), status: user?.role === 'admin' ? STATUS_OPTIONS[0].value : 'ONAY BEKLİYOR', officerName: `${user?.firstName || ''} ${user?.lastName || ''}`.trim(), badgeNumber: schema?.roster?.find((item) => item.user_name?.trim().toLocaleLowerCase('tr-TR') === `${user?.firstName || ''} ${user?.lastName || ''}`.trim().toLocaleLowerCase('tr-TR'))?.badge_number || '' }); setEvidence([]); setEditingId(null); setEditingProfileId(null) }
  const saveToSystem = async () => {
    setSaving(true)
    try {
      const savedForm = user.role === 'admin' || editingId ? form : { ...form, status: 'ONAY BEKLİYOR' }
      const payload = await toApiCaseFile(savedForm, evidence, editingProfileId || user.id)
      if (editingId) {
        const previous = inspectedFile || archive.find((item) => String(item.id) === String(editingId)) || {}
        const history = Array.isArray(previous.activityHistory) ? previous.activityHistory : []
        const now = new Date().toISOString()
        const issueWasReported = Boolean(previous.issueReport)
        const nextStatus = issueWasReported ? 'ONAY BEKLİYOR' : payload.status
        const statusChanged = Boolean(previous.status && previous.status !== nextStatus)
        const activityHistory = [
          ...history,
          { type: 'edited', actor: `${user.firstName} ${user.lastName}`.trim(), actorId: String(user.id), at: now, details: issueWasReported ? 'Sorun bildirimi sonrası dosya düzenlendi.' : 'Dosya güncellendi.' },
          ...(statusChanged ? [{ type: 'status_changed', actor: `${user.firstName} ${user.lastName}`.trim(), actorId: String(user.id), at: now, details: `Durum ${previous.status || '—'} → ${nextStatus} olarak değiştirildi.` }] : []),
        ]
        const changes = {
          ...payload,
          createdAt: previous.createdAt || payload.createdAt,
          activityHistory,
          ...(issueWasReported ? { issueReport: '', issueReportedBy: '', issueReportedAt: '', rejected: false, rejectedBy: '', rejectedAt: '', rejectionReason: '', amirApproval: '', status: 'ONAY BEKLİYOR' } : {}),
        }
        const updated = await updateCaseFileRecord(editingId, changes)
        setInspectedFile(updated)
        setArchive((items) => items.map((item) => String(item.id) === String(editingId) ? updated : item))
        setForm((current) => ({ ...current, ...(issueWasReported ? { issueReport: '', issueReportedBy: '', issueReportedAt: '', rejected: false, rejectedBy: '', rejectedAt: '', rejectionReason: '', amirApproval: '', status: 'ONAY BEKLİYOR' } : {}) }))
      } else {
        const now = new Date().toISOString()
        const created = await saveCaseFile({ ...payload, createdAt: now, activityHistory: [{ type: 'created', actor: `${user.firstName} ${user.lastName}`.trim(), actorId: String(user.id), at: now, details: 'Dosya oluşturuldu.' }] })
        setArchive((items) => [created, ...items])
      }
      return true
    } catch (error) {
      if (error.status === 413) {
        alert('Yüklenen görseller çok büyük. Daha küçük bir görsel yükleyin veya görseli kaldırıp yeniden deneyin.')
      } else {
        alert(`Dosya kaydedilemedi: ${error.message}`)
      }
      return false
    } finally {
      setSaving(false)
    }
  }
  const handleSave = async () => { const saved = await saveToSystem(); if (!saved) return; setToast(editingId ? 'Dosya başarıyla güncellendi!' : 'Dosya sisteme kaydedildi!'); if (clearAfterSave) startNewFile() }
  const handleDownload = async () => {
    const preview = previewRef.current
    setBusy(true)
    try {
      const { exportNodeToPng } = await import('./lib/exportImage')
      await exportNodeToPng(preview, `${form.caseId || 'LSPD-DOSYA'}.png`)
      const saved = await saveToSystem()
      if (saved) setToast('PNG indirildi ve dosya sisteme kaydedildi.')
    } catch (error) { console.error(error); alert(`PNG oluşturulamadı: ${error.message || 'Bilinmeyen hata.'}`) }
    finally { setBusy(false) }
  }
  const openCaseFile = (file) => { const loaded = fromApiCaseFile(file); setForm(loaded.form); setEvidence(loaded.evidence); setEditingId(file.id); setEditingProfileId(file.profil_id || null); setInspectedFile(file); setView('inspect') }
  const removeCaseFile = async (file) => { if (!window.confirm(`${file.caseId || 'Bu dosya'} kalıcı olarak silinsin mi?`)) return; setDeletingId(file.id); try { await deleteCaseFile(file.id); setArchive((current) => current.filter((item) => item.id !== file.id)) } catch (error) { alert(`Dosya silinemedi: ${error.message}`) } finally { setDeletingId(null) } }
  const changeCaseFileStatus = async (file, status) => {
    if (!canChangeCaseFileStatus) return
    if (status === file.status) return
    setUpdatingId(file.id)
    try {
      const now = new Date().toISOString()
      const updated = await updateCaseFileRecord(file.id, { status, activityHistory: [...(file.activityHistory || []), { type: 'status_changed', actor: `${user.firstName} ${user.lastName}`.trim(), actorId: String(user.id), at: now, details: `Durum ${file.status || '—'} → ${status} olarak değiştirildi.` }] })
      setArchive((current) => current.map((item) => item.id === file.id ? updated : item))
      setToast('Dosya durumu güncellendi!')
    } catch (error) {
      alert(`Dosya durumu güncellenemedi: ${error.message}`)
    } finally {
      setUpdatingId(null)
    }
  }
  const recordApprovalAction = async (file, action, details = '') => {
    if (!canApproveCaseFiles) return
    setUpdatingId(file.id)
    const actor = `${user.firstName || ''} ${user.lastName || ''}`.trim()
    const now = new Date().toISOString()
    const history = Array.isArray(file.activityHistory) ? file.activityHistory : []
    let changes
    if (action === 'approve') {
      if (file.amirApproval || file.rejected) return setUpdatingId(null)
      changes = { amirApproval: actor, approvedAt: now, rejected: false, status: 'AÇIK', issueReport: '', issueReportedBy: '', issueReportedAt: '', activityHistory: [...history, { type: 'approved', actor, actorId: String(user.id), at: now, details: 'Dosya onaylandı.' }, ...(file.status !== 'AÇIK' ? [{ type: 'status_changed', actor, actorId: String(user.id), at: now, details: `Durum ${file.status || '—'} → AÇIK olarak değiştirildi.` }] : [])] }
    } else if (action === 'reject') {
      if (file.amirApproval || file.rejected) return setUpdatingId(null)
      changes = { amirApproval: '', rejected: true, rejectedBy: actor, rejectedAt: now, rejectionReason: details.trim(), status: 'REDDEDİLDİ', issueReport: '', issueReportedBy: '', issueReportedAt: '', activityHistory: [...history, { type: 'rejected', actor, actorId: String(user.id), at: now, details: details.trim() || 'Dosya gerekçe belirtilmeden reddedildi.' }, ...(file.status !== 'REDDEDİLDİ' ? [{ type: 'status_changed', actor, actorId: String(user.id), at: now, details: `Durum ${file.status || '—'} → REDDEDİLDİ olarak değiştirildi.` }] : [])] }
    } else {
      changes = { amirApproval: '', approvedAt: '', rejected: false, rejectedBy: '', rejectedAt: '', rejectionReason: '', issueReport: details.trim(), issueReportedBy: actor, issueReportedAt: now, status: 'SORUN BİLDİRİLDİ', activityHistory: [...history, { type: 'issue_reported', actor, actorId: String(user.id), at: now, details: details.trim() || 'Sorun için açıklama girilmedi.' }, ...(file.status !== 'SORUN BİLDİRİLDİ' ? [{ type: 'status_changed', actor, actorId: String(user.id), at: now, details: `Durum ${file.status || '—'} → SORUN BİLDİRİLDİ olarak değiştirildi.` }] : [])] }
    }
    try {
      const updated = await updateCaseFileRecord(file.id, changes)
      setArchive((current) => current.map((item) => String(item.id) === String(file.id) ? updated : item))
      if (action === 'approve') {
        const seen = [...new Set([...seenApprovals, String(file.id)])]
        setSeenApprovals(seen)
        try { localStorage.setItem(`pd-seen-approvals-${user.id}`, JSON.stringify(seen)) } catch {}
      }
      setToast(action === 'approve' ? 'Dosya onaylandı; dosya sahibine bildirim gönderildi.' : action === 'reject' ? 'Dosya reddedildi; dosya sahibine bildirim gönderildi.' : 'Sorun bildirildi; dosya sahibine bildirim gönderildi.')
      return true
    } catch (error) { alert(`İşlem tamamlanamadı: ${error.message}`); return false }
    finally { setUpdatingId(null) }
  }
  const openNotification = (item, showAnnouncement = false) => {
    setNotificationSeenAt((current) => {
      if (current[item.id]) return current
      const next = { ...current, [item.id]: Date.now() }
      try { localStorage.setItem(`pd-notification-seen-${user.id}`, JSON.stringify(next)) } catch {}
      return next
    })
    if (item.type === 'announcement') { setHeaderPanel(showAnnouncement ? 'notifications' : null); return }
    if (item.type === 'approved') {
      const seen = [...new Set([...seenApprovals, String(item.file.id)])]
      setSeenApprovals(seen)
      try { localStorage.setItem(`pd-seen-approvals-${user.id}`, JSON.stringify(seen)) } catch {}
    }
    setHeaderPanel(null)
    if (item.type === 'pending') navigate('archive')
    else openCaseFile(item.file)
  }
  const updateTheme = (nextTheme, mode = 'preset') => {
    setTheme(nextTheme)
    setColorMode(mode)
    try { localStorage.setItem('pd-site-theme', nextTheme) } catch {}
  }
  const useRgbTheme = () => {
    if (activeSavedTheme) setThemeColors(activeSavedTheme.colors)
    setColorMode('rgb')
  }
  const validateThemeName = (name, excludeThemeId) => {
    const normalizedName = normalizeThemeName(name)
    if (!normalizedName) return 'Tema adını girin.'
    if (name.trim().normalize('NFC').length > 40) return 'Tema adı en fazla 40 karakter olabilir.'
    if (savedThemes.some((item) => item.id !== excludeThemeId && normalizeThemeName(item.name) === normalizedName)) {
      return 'Bu adla kayıtlı bir tema var.'
    }
    return ''
  }
  const saveRgbTheme = (name) => {
    const error = validateThemeName(name)
    if (error) return error
    const saved = { id: uid(), name: name.trim(), base: theme, colors: { ...themeColors } }
    setSavedThemes((items) => [...items, saved])
    setColorMode(`saved:${saved.id}`)
    return ''
  }
  const updateSavedTheme = (id, name, colors) => {
    const error = validateThemeName(name, id)
    if (error) return error
    setSavedThemes((items) => items.map((item) => item.id === id ? { ...item, name: name.trim(), colors } : item))
    return ''
  }
  const deleteSavedTheme = (id) => {
    setSavedThemes((items) => items.filter((item) => item.id !== id))
    if (colorMode === `saved:${id}`) updateTheme('original')
  }
  const updateThemeColor = (area, color) => {
    setColorMode('rgb')
    setThemeColors((current) => withThemeColor(current, area, color))
  }
  const sendAnnouncement = async (comment, mentions) => {
    if (!canSendAnnouncements) throw new Error('Bu işlem için rütbe yetkiniz yok.')
    const created = await createAnnouncement({ comment, mentions, authorId: user.id, authorName: `${user.firstName || ''} ${user.lastName || ''}`.trim() })
    setAnnouncements((current) => [created, ...current])
    setToast('Duyuru tüm personele gönderildi.')
    return true
  }
  const removeAnnouncement = async (item) => {
    if (user?.role !== 'admin' && String(item.authorId) !== String(user?.id)) return
    if (!window.confirm('Bu genel duyuru kalıcı olarak silinsin mi?')) return
    try {
      await deleteComment(item.postId)
      setAnnouncements((current) => current.filter((post) => String(post.id) !== String(item.postId)))
      setToast('Duyuru silindi.')
    } catch (error) { alert(`Duyuru silinemedi: ${error.message}`) }
  }

  if (!user) return <><LoginScreen onLogin={login} busy={authBusy} error={authError} />{showSplash && <SplashScreen leaving={splashLeaving} />}</>

  const menuItems = [...navigation, ['profile', UserRound, 'Profil'], ...(user.role === 'admin' ? [['admin', Shield, 'Yönetim']] : [])]
  const profileMenuExpanded = headerPanel === 'account' || headerPanel === 'settings'
  const mobileMenuOpen = headerPanel === 'navigation'

  const toggleHeader = (panel) => {
    setHeaderPanel((current) => current === panel || (panel === 'account' && current === 'settings') ? null : panel)
  }

  const closeMobileMenu = () => {
    setHeaderPanel(null)
    mobileMenuToggleRef.current?.focus()
  }

  const logout = () => {
    sessionStorage.removeItem('pd-user-id')
    setApiToken('')
    setHeaderPanel(null)
    setAnnouncementOpen(false)
    setUser(null)
    setView('home')
    setArchive([])
    setUsers([])
    setSchema(null)
    setAnnouncements([])
    setForm(createInitialForm())
    setEvidence([])
    setEditingId(null)
    setEditingProfileId(null)
    setInspectedFile(null)
  }

  const activeColors = themePreview?.colors ?? activeSavedTheme?.colors ?? (colorMode === 'rgb' ? themeColors : null)

  return <div data-theme={themePreview?.base ?? activeSavedTheme?.base ?? theme} className="app-shell dashboard-shell"
    style={activeColors ? themeColorStyle(activeColors) : undefined}>
    {showSplash && <SplashScreen leaving={splashLeaving} />}
    <Toast message={toast} onClose={() => setToast('')} />
    {mobileMenuOpen && <button type="button" tabIndex={-1} className="sidebar-backdrop" aria-label="Menüyü kapat" onClick={closeMobileMenu} />}
    <aside ref={sidebarRef} className={`dashboard-sidebar${mobileMenuOpen ? ' sidebar-open' : ''}`} id="dashboard-sidebar">
      <button type="button" className="sidebar-close" aria-label="Sol menüyü kapat" onClick={closeMobileMenu}><X /></button>
      <button type="button" onClick={() => navigate('home')} className="site-brand">
        <RiceBadge className="sidebar-logo" />
        <span><strong>WYBE-LSPD</strong><small>Los Santos Polis Departmanı</small></span>
      </button>
      <nav className="site-nav" aria-label="Ana gezinme">
        {navigation.map(([id, Icon, label]) => (
          <button type="button" key={id} onClick={() => navigate(id)} className={view === id ? 'selected' : ''}
            aria-current={view === id ? 'page' : undefined}>
            <Icon /><span>{label}{id === 'archive' && approvedAnnouncementCount > 0 && <b className="nav-notification-badge" aria-hidden="true">{approvedAnnouncementCount}</b>}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-utilities">
        <button type="button" onClick={() => navigate('profile')} aria-current={view === 'profile' ? 'page' : undefined}><UserRound /><span>Profil</span></button>
        {user.role === 'admin' && <button type="button" onClick={() => navigate('admin')} aria-current={view === 'admin' ? 'page' : undefined}><Shield /><span>Yönetim</span></button>}
      </div>
    </aside>
    <div className="dashboard-main">
      <header className="site-header">
        <div className="site-header-inner">
          <button ref={mobileMenuToggleRef} type="button" className="mobile-menu-toggle" aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={mobileMenuOpen} aria-controls="dashboard-sidebar" onClick={() => toggleHeader('navigation')}>
            {mobileMenuOpen ? <X /> : <Menu />}
          </button>
          <DashboardSearch pages={menuItems} files={archive} onNavigate={navigate} onOpenFile={openCaseFile} />
          <div className="account-actions" ref={headerActionsRef}>
            <button type="button" onClick={() => toggleHeader('notifications')} aria-label="Bildirimleri aç"
              aria-expanded={headerPanel === 'notifications'} className="notification-toggle">
              <Bell />{unreadNotificationCount > 0 && <span className="unread-dot" />}
            </button>
            {headerPanel === 'notifications' && <NotificationsPanel items={notifications} unreadCount={unreadNotificationCount}
              onClose={() => setHeaderPanel(null)} onOpen={openNotification} onDelete={removeAnnouncement}
              onMention={(person) => openProfile(person.userId, person.displayName)} />}
            <button type="button" className="account-profile" onClick={() => toggleHeader('account')}
              aria-label="Hesap menüsü" aria-expanded={profileMenuExpanded}>
              <PersonAvatar src={user.logoUrl} className="account-person-avatar" />
              <span className="account-profile-copy">
                <strong>{user.firstName} {user.lastName}</strong>
                <small>{currentRosterEntry?.badge_number ? `Rozet #${currentRosterEntry.badge_number}` : currentRank || (user.role === 'admin' ? 'Yönetici' : 'Personel')}</small>
              </span>
              <ChevronDown className="account-chevron" />
            </button>
            {headerPanel === 'account' && <div className="header-popover account-menu">
              <button type="button" onClick={() => navigate('profile')}><UserRound />Profil</button>
              <button type="button" onClick={() => setHeaderPanel('settings')}><Settings />Ayarlar</button>
              {canSendAnnouncements && <button type="button" onClick={() => { setHeaderPanel(null); setAnnouncementOpen(true) }}><Megaphone />Duyuru oluştur</button>}
              <button type="button" onClick={logout}><LogOut />Çıkış yap</button>
            </div>}
            {headerPanel === 'settings' && <HeaderSettingsPanel theme={theme} colorMode={colorMode} onChange={updateTheme} colors={themeColors}
              savedThemes={savedThemes} onSaveTheme={saveRgbTheme} onSelectSaved={(item) => updateTheme(item.base, `saved:${item.id}`)}
              onUpdateTheme={updateSavedTheme} onDeleteTheme={deleteSavedTheme}
              onUseRgb={useRgbTheme} onPreviewTheme={setThemePreview}
              onColorChange={updateThemeColor} onBack={() => setHeaderPanel('account')} />}
          </div>
        </div>
      </header>
    {announcementOpen && <AnnouncementComposer roster={schema?.roster || []} users={users} onSend={sendAnnouncement} onClose={() => setAnnouncementOpen(false)} />}
    {view === 'home' && <HomeScreen onNavigate={navigate} onOpenCaseFile={openCaseFile} onOpenNotification={(item) => openNotification(item, true)}
      onShowNotifications={() => setHeaderPanel('notifications')} users={users} archive={archive} schema={schema} notifications={notifications} />}
    {view === 'handbook' && <HandbookPanel />}
    {view === 'codes' && <CodesPanel />}
    {view === 'admin' && user.role === 'admin' && <AdminPanel users={users} currentUserId={user.id} onCreateUser={createManagedUser} onDeleteUser={removeManagedUser} onUsersRefresh={async () => setUsers(await listUsers())} />}
    {view === 'schema' && <SchemaPanel schema={schema} loading={schemaLoading} error={schemaError} onRefresh={loadSchema} onAdd={addSchemaMember} onUpdate={editSchemaMember} onDelete={removeSchemaMember} onOpenProfile={openProfile} users={users} currentUser={user} isAdmin={user.role === 'admin'} />}
    {view === 'profile' && <ProfilePanel key={profileTargetId || user.id} users={users} currentUser={user} profileUserId={profileTargetId || user.id}
      profileName={profileTargetName} onOpenProfile={openProfile} onOpenCaseFile={openCaseFile} schema={schema} schemaLoading={schemaLoading}
      onChangePassword={changeOwnPassword} onChangePhoto={(logoUrl) => changeProfileMedia({ logoUrl })}
      onChangeBanner={(bannerUrl) => changeProfileMedia({ bannerUrl })} />}
    {view === 'archive' && <ArchivePanel files={archive} loading={archiveLoading} error={archiveError} onRefresh={loadArchive} onOpen={openCaseFile} onDelete={removeCaseFile} onStatusChange={changeCaseFileStatus} onAction={recordApprovalAction} deletingId={deletingId} updatingId={updatingId} isAdmin={user.role === 'admin'} canChangeStatus={canChangeCaseFileStatus} canApprove={canApproveCaseFiles} />}
    {view === 'inspect' && <main className="workspace-page"><header className="workspace-card workspace-header"><div><p className="workspace-accent text-xs font-medium">Dosya İnceleme</p><h1 className="workspace-title">{form.caseId || 'Dosya'}</h1></div>{canEditInspectedFile && <button onClick={() => setView('create')} className="workspace-button"><Pencil className="h-4 w-4" /> Düzenle</button>}</header><div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_310px]"><section className="workspace-card workspace-preview overflow-auto" tabIndex={0} aria-label="Dosya önizlemesi"><div className="mx-auto w-fit"><DocumentPreview form={form} evidence={evidence} /></div></section><aside className="space-y-4"><section className="workspace-card p-5"><h3 className="font-bold text-white">Dosya notları</h3>{form.rejected && <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3"><p className="text-xs font-bold uppercase tracking-wider text-red-300">Reddetme nedeni · {form.rejectedBy || 'Yetkili'} · {form.rejectedAt ? formatTurkeyDateTime(form.rejectedAt) : ''}</p><p className="mt-2 whitespace-pre-wrap text-sm text-red-100">{form.rejectionReason || 'Gerekçe belirtilmedi.'}</p></div>}{form.issueReport && <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3"><p className="text-xs font-bold uppercase tracking-wider text-amber-300">Bildirilen sorun · {form.issueReportedBy || 'Yetkili'} · {form.issueReportedAt ? formatTurkeyDateTime(form.issueReportedAt) : ''}</p><p className="mt-2 whitespace-pre-wrap text-sm text-amber-100">{form.issueReport}</p></div>}{!form.rejected && !form.issueReport && <p className="mt-3 text-sm text-slate-500">Bu dosyada ek not bulunmuyor.</p>}</section><section className="workspace-card p-5"><h3 className="font-bold text-white">İşlem geçmişi</h3><div className="mt-4 space-y-4">{(inspectedFile?.activityHistory || []).length ? [...inspectedFile.activityHistory].reverse().map((entry, index) => <div key={`${entry.at}-${index}`} className="border-l-2 border-slate-700 pl-3"><p className="text-sm font-semibold text-slate-200">{entry.details || entry.type}</p><p className="mt-1 text-xs text-slate-400">{entry.actor || 'Bilinmeyen kullanıcı'} · {entry.at ? formatTurkeyDateTime(entry.at) : 'Tarih yok'}</p></div>) : <p className="text-sm text-slate-500">Henüz işlem kaydı yok.</p>}</div></section></aside></div></main>}
    {view === 'create' && <main className="workspace-page workspace-editor">
      <header className="workspace-card workspace-header">
        <div><h1 className="workspace-title">{editingId ? 'Dosyayı düzenle' : 'Dosya oluşturma'}</h1></div>
      </header>
      <div className="workspace-editor-grid">
        <FormPanel form={form} setField={setField} onRegenerateId={() => setField('caseId', generateCaseId())} evidence={evidence} addFiles={addFiles} updateCaption={(id, caption) => setEvidence((current) => current.map((item) => item.id === id ? { ...item, caption } : item))} removeEvidence={(id) => setEvidence((current) => current.filter((item) => item.id !== id))} onDownload={handleDownload} onSave={handleSave} onNewFile={startNewFile} busy={busy} saving={saving} clearAfterSave={clearAfterSave} setClearAfterSave={setClearAfterSave} isEditing={Boolean(editingId)} canChangeStatus={canChangeCaseFileStatus} roster={schema?.roster || []} users={users} />
        <section className="workspace-card min-w-0">
          <header className="workspace-section-heading"><h2 className="text-sm font-semibold">Canlı önizleme</h2></header>
          <div className="workspace-preview overflow-auto" tabIndex={0} role="region" aria-label="Canlı dosya önizlemesi">
            <div className="mx-auto w-fit"><DocumentPreview ref={previewRef} form={form} evidence={evidence} /></div>
          </div>
        </section>
      </div>
    </main>}

    </div>
  </div>
}
