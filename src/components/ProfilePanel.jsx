import { useEffect, useId, useMemo, useState } from 'react'
import { ArrowLeft, BadgeCheck, BarChart3, Building2, CheckCircle2, ChevronsUp, CircleDot, Clock3, FileText, FolderOpen, Heart, LayoutGrid, MessageSquareText, Send, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { createComment, createProfileLike, deleteComment, listComments } from '../lib/commentsApi'
import { formatTurkeyDate, formatTurkeyDateTime } from '../lib/helpers'
import { listCaseFiles } from '../lib/caseFilesApi'
import PersonAvatar from './PersonAvatar'
import ProfilePhotoEditor from './ProfilePhotoEditor'
import ProfileHistory from './ProfileHistory'
import ProfilePasswordDialog from './ProfilePasswordDialog'
import CroppedImage from './CroppedImage'
import RiceBadge from './RiceBadge'

function ProfileBanner({ src }) {
  const [failedImage, setFailedImage] = useState(null)
  return <div className="profile-banner" aria-hidden="true">
    {src && src !== failedImage && <CroppedImage src={src} className="profile-banner-image" onError={() => setFailedImage(src)} />}
  </div>
}
const displayName = (user) => `${user?.firstName || ''} ${user?.lastName || ''}`.trim()
const isLikeRecord = (item) => item.type === 'like' || (Number(item.rating) === 0 && !String(item.comment || '').trim())

export default function ProfilePanel({ users, currentUser, profileUserId, profileName, onOpenProfile, onOpenCaseFile, schema, schemaLoading, onChangePassword, onChangePhoto, onChangeBanner }) {
  const [comments, setComments] = useState([])
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [commentsError, setCommentsError] = useState('')
  const [commentText, setCommentText] = useState('')
  const [sending, setSending] = useState(false)
  const [liking, setLiking] = useState(false)
  const [deletingCommentId, setDeletingCommentId] = useState(null)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [caseFiles, setCaseFiles] = useState([])
  const [caseFilesLoading, setCaseFilesLoading] = useState(true)
  const [caseFilesError, setCaseFilesError] = useState('')
  const [tab, setTab] = useState('overview')
  const [sortComments, setSortComments] = useState('new')
  const tabGroup = useId()

  const profileUser = users.find((item) => String(item.id) === String(profileUserId)) || (String(profileUserId) === String(currentUser.id) ? currentUser : { id: profileUserId, firstName: profileName, role: 'user' })
  const ownProfile = String(profileUser.id) === String(currentUser.id)
  const profileId = String(profileUser.id)
  const profileComments = useMemo(() => comments.filter((item) => !isLikeRecord(item) && String(item.profile_id) === profileId).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)), [comments, profileId])
  const profileLikes = useMemo(() => comments.filter((item) => isLikeRecord(item) && String(item.profile_id) === profileId), [comments, profileId])
  const authoredFiles = useMemo(() => caseFiles.filter((item) => String(item.profil_id) === profileId).sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0)), [caseFiles, profileId])
  const alreadyLiked = profileLikes.some((item) => String(item.author_id) === String(currentUser.id))
  const rosterEntry = schema?.roster?.find((entry) => entry.user_name?.trim().normalize('NFC').toLocaleLowerCase('tr-TR') === displayName(profileUser).normalize('NFC').toLocaleLowerCase('tr-TR'))

  useEffect(() => {
    let active = true
    setCommentsLoading(true); setCommentsError('')
    listComments().then((data) => { if (active) setComments(data) }).catch((error) => { if (active) setCommentsError(error.message) }).finally(() => { if (active) setCommentsLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setCaseFilesLoading(true); setCaseFilesError('')
    listCaseFiles().then((data) => { if (active) setCaseFiles(data) }).catch((error) => { if (active) setCaseFilesError(error.message) }).finally(() => { if (active) setCaseFilesLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    setCommentText(''); setFormError(''); setNotice('')
  }, [profileId])

  async function submit(event) {
    event.preventDefault(); setFormError(''); setNotice(''); setSending(true)
    try {
      const created = await createComment({ profileId: profileUser.id, comment: commentText, authorId: currentUser.id })
      setComments((items) => [...items, created]); setCommentText(''); setNotice('Yorumunuz profile eklendi.')
    } catch (error) { setFormError(error.message || 'Yorum gönderilemedi.') }
    finally { setSending(false) }
  }

  async function likeProfile() {
    if (ownProfile || alreadyLiked || liking || commentsLoading || commentsError) return
    setFormError(''); setNotice(''); setLiking(true)
    try {
      const created = await createProfileLike({ profileId: profileUser.id, authorId: currentUser.id })
      setComments((items) => [...items, created]); setNotice('Beğeniniz kaydedildi.')
    } catch (error) { setFormError(error.message || 'Beğeni kaydedilemedi.') }
    finally { setLiking(false) }
  }

  async function removeComment(item) {
    if (deletingCommentId) return
    setFormError(''); setNotice(''); setDeletingCommentId(item.id)
    try {
      await deleteComment(item.id)
      setComments((items) => items.filter((comment) => String(comment.id) !== String(item.id)))
      setNotice('Yorum silindi.')
    } catch (error) { setFormError(error.message || 'Yorum silinemedi.') }
    finally { setDeletingCommentId(null) }
  }

  const info = [
    ['Ad Soyad', displayName(profileUser)],
    ['Rütbe', rosterEntry?.rank],
    ['Birim', rosterEntry?.unit],
    ['Rozet numarası', rosterEntry?.badge_number],
  ]
  const tabs = [
    ['overview', LayoutGrid, 'Genel Bakış'],
    ['details', UserRound, 'Kişisel Bilgiler'],
    ['history', Clock3, 'Hizmet Geçmişi'],
    ['files', FolderOpen, 'Dosyalar'],
    ['comments', MessageSquareText, `Yorumlar (${profileComments.length})`],
  ]
  const stats = [
    [FolderOpen, authoredFiles.length, 'Oluşturulan dosya'],
    [CheckCircle2, authoredFiles.filter((file) => file.status === 'KAPALI' && !file.rejected).length, 'Tamamlanan dosya'],
    [ShieldCheck, authoredFiles.filter((file) => file.amirApproval && !file.rejected).length, 'Onaylanan dosya'],
  ]
  const badge = rosterEntry?.badge_number ? `#${rosterEntry.badge_number}` : null

  function changeTabFromKeyboard(event, index) {
    const moves = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }
    if (!Object.hasOwn(moves, event.key)) return
    event.preventDefault()
    const target = tabs[moves[event.key]][0]
    setTab(target)
    document.getElementById(`${tabGroup}-${target}`)?.focus()
  }

  const infoPanel = <section className="workspace-card profile-section">
    <h2><UserRound />Kişisel Bilgiler</h2>
    <dl className="profile-info">{info.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
  </section>

  const commentsPanel = <section className="workspace-card profile-section profile-comments">
    <header><h2><MessageSquareText />Yorumlar ({profileComments.length})</h2>
      <label><span className="sr-only">Yorum sıralaması</span><select className="workspace-input" value={sortComments}
        onChange={(event) => setSortComments(event.target.value)}><option value="new">En yeni</option><option value="old">En eski</option></select></label>
    </header>
    {commentsLoading ? <p className="profile-panel-message">Yorumlar yükleniyor…</p> :
      commentsError ? <p className="profile-panel-message" role="alert">Yorumlar yüklenemedi. {commentsError}</p> :
      profileComments.length ? <ul className="profile-comment-list">{(sortComments === 'old' ? [...profileComments].reverse() : profileComments).map((item) => {
        const author = users.find((person) => String(person.id) === String(item.author_id))
        const canDelete = currentUser.role === 'admin' || String(item.author_id) === String(currentUser.id)
        return <li key={item.id}>
          <PersonAvatar src={author?.logoUrl} className="profile-comment-avatar" />
          <div className="profile-comment-copy">
            <div>{author ? <button type="button" onClick={() => onOpenProfile(author.id)}>{displayName(author)}</button> : <strong>LSPD personeli</strong>}
              {item.created_at && <time dateTime={item.created_at}>{formatTurkeyDateTime(item.created_at)}</time>}
            </div>
            <p>{item.comment}</p>
          </div>
          {canDelete && <button type="button" className="workspace-button workspace-icon-button" aria-label="Yorumu sil"
            onClick={() => removeComment(item)} disabled={deletingCommentId !== null}><Trash2 /></button>}
        </li>
      })}</ul> : <p className="profile-panel-message">Henüz yorum yok.</p>}
    {!ownProfile && <form className="profile-comment-form" onSubmit={submit}>
      <PersonAvatar src={currentUser.logoUrl} className="profile-comment-avatar" />
      <textarea className="workspace-input" aria-label="Yorum yaz" placeholder="Yorum yaz…" value={commentText}
        onChange={(event) => setCommentText(event.target.value)} required maxLength={1000} rows={2} />
      <button className="workspace-button workspace-button-primary" aria-label="Yorumu gönder" disabled={sending || !commentText.trim()}><Send /></button>
    </form>}
    {formError && <p role="alert" className="profile-panel-message text-rose-200">{formError}</p>}
    {notice && <p role="status" className="profile-panel-message">{notice}</p>}
  </section>

  return <main className="workspace-page personnel-profile">
    <header className="profile-page-title">
      {!ownProfile && <button type="button" className="workspace-button" onClick={() => onOpenProfile(currentUser.id)}><ArrowLeft />Profilime dön</button>}
      <h1 className="workspace-title"><UserRound />{ownProfile ? 'Profilim' : 'Personel Profili'}</h1>
    </header>
    <section className="workspace-card profile-hero" aria-label={displayName(profileUser)}>
      <ProfileBanner src={profileUser.bannerUrl} />
      {ownProfile && <ProfilePhotoEditor kind="banner" src={profileUser.bannerUrl} onChangePhoto={onChangeBanner} />}
      <div className="profile-hero-action">
        <button type="button" className="workspace-button profile-like" onClick={likeProfile} aria-pressed={!ownProfile ? alreadyLiked : undefined}
          disabled={ownProfile || alreadyLiked || liking || commentsLoading || Boolean(commentsError)}>
          <Heart className={alreadyLiked ? 'fill-current' : ''} />{ownProfile ? 'Beğenilerim' : alreadyLiked ? 'Beğenildi' : 'Beğen'} ({profileLikes.length})
        </button>
      </div>
      <div className="profile-hero-identity">
        {ownProfile ? <ProfilePhotoEditor src={profileUser.logoUrl} onChangePhoto={onChangePhoto} /> :
          <PersonAvatar src={profileUser.logoUrl} className="profile-hero-avatar" />}
        <div>
          {!ownProfile && <p className="profile-role-tag">LSPD Personeli</p>}
          <h2>{displayName(profileUser) || 'İsimsiz personel'}</h2>
          {badge && <p>{badge}</p>}
          {ownProfile && <p className="profile-role-tag">{profileUser.role === 'admin' ? 'Yönetici' : 'Departman personeli'}</p>}
        </div>
      </div>
      <dl className="profile-hero-facts">
        {[[ChevronsUp, 'Rütbe', rosterEntry?.rank], [Building2, 'Birim', rosterEntry?.unit], [BadgeCheck, 'Rozet Numarası', rosterEntry?.badge_number],
          [CircleDot, 'Durum', schemaLoading ? 'Yükleniyor…' : rosterEntry ? 'Kadroda' : 'Kadro kaydı yok']].map(([Icon, label, value]) =>
          <div key={label}><Icon /><span><dt>{label}</dt><dd>{value || '—'}</dd></span></div>)}
      </dl>
    </section>
    <div className="workspace-card profile-navigation">
      <div className="profile-tabs" role="tablist" aria-label="Profil bölümleri">
        {tabs.map(([id, Icon, label], index) => <button type="button" role="tab" id={`${tabGroup}-${id}`} aria-selected={tab === id}
          aria-controls={`${tabGroup}-panel`} tabIndex={tab === id ? 0 : -1} key={id} onClick={() => setTab(id)}
          onKeyDown={(event) => changeTabFromKeyboard(event, index)}><Icon />{label}</button>)}
      </div>
      {ownProfile && <ProfilePasswordDialog onChangePassword={onChangePassword} />}
    </div>
    <div role="tabpanel" id={`${tabGroup}-panel`} aria-labelledby={`${tabGroup}-${tab}`} className="profile-tab-content">
      {tab === 'overview' && <>
        <div className="profile-overview">
          <section className="workspace-card profile-section">
            <h2><BarChart3 />İstatistikler</h2>
            {caseFilesLoading ? <p className="profile-panel-message">Dosyalar yükleniyor…</p> : caseFilesError ?
              <p className="profile-panel-message" role="alert">Dosyalar yüklenemedi. {caseFilesError}</p> :
              <dl className="profile-stats">{stats.map(([Icon, count, label]) => <div key={label}><Icon /><span><dt>{label}</dt><dd>{count}</dd></span></div>)}</dl>}
          </section>
          <div className="profile-identity-panels">{infoPanel}
            <section className="workspace-card profile-section"><h2><ShieldCheck />Rozet</h2>
              <div className="profile-id-card"><RiceBadge className="profile-id-logo" /><div><strong>{displayName(profileUser)}</strong>
                <span>{badge || 'Rozet numarası yok'}</span><small>Los Santos Polis Departmanı</small></div></div>
            </section>
          </div>
        </div>
        {commentsPanel}
      </>}
      {tab === 'details' && infoPanel}
      {tab === 'history' && <ProfileHistory profileId={profileId} files={caseFiles} comments={comments} onOpenCaseFile={onOpenCaseFile} />}
      {tab === 'files' && <section className="workspace-card profile-section">
        <h2><FolderOpen />{ownProfile ? 'Oluşturduğum dosyalar' : 'Oluşturduğu dosyalar'}</h2>
        {caseFilesLoading ? <p className="profile-panel-message">Dosyalar yükleniyor…</p> :
          caseFilesError ? <p className="profile-panel-message" role="alert">Dosyalar yüklenemedi. {caseFilesError}</p> :
          authoredFiles.length ? <ul className="profile-file-list">{authoredFiles.map((file) => <li key={file.id}>
            <button type="button" onClick={() => onOpenCaseFile(file)}><FileText /><span><strong>{file.title || file.documentType || 'Dosya'}</strong>
              <small>{[file.caseId, formatTurkeyDate(file.createdAt || file.date || ''), file.documentType].filter(Boolean).join(' · ')}</small></span>
              <span className="status-pill info">{file.rejected ? 'Reddedildi' : file.status || 'Kayıtlı'}</span></button>
          </li>)}</ul> : <p className="profile-panel-message">Henüz dosya oluşturulmamış.</p>}
      </section>}
      {tab === 'comments' && commentsPanel}
    </div>
  </main>
}
