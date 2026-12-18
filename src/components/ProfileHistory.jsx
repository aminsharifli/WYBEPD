import { useEffect, useState } from 'react'
import { Clock3 } from 'lucide-react'
import { apiRequest } from '../lib/api'
import { formatTurkeyDateTime } from '../lib/helpers'

const caseLabels = {
  insert: 'Dosya oluşturdu', update: 'Dosyayı düzenledi', delete: 'Dosyayı sildi',
  approve: 'Dosyayı onayladı', reject: 'Dosyayı reddetti', report: 'Sorun bildirdi', status: 'Dosya durumunu değiştirdi',
}
const commentLabels = {
  insert_comment: 'Yorum yazdı', delete_comment: 'Yorumu sildi', insert_like: 'Profili beğendi',
  delete_like: 'Beğeniyi kaldırdı', insert_announcement: 'Duyuru yayımladı', delete_announcement: 'Duyuruyu sildi',
}
const userLabels = {
  insert: 'Hesap oluşturdu', update: 'Hesabı düzenledi', delete: 'Hesabı sildi',
  photo: 'Profil fotoğrafını değiştirdi', banner: 'Profil bannerını değiştirdi', password: 'Şifresini değiştirdi',
}
const entities = { ranks: 'Rütbe', units: 'Birim', roster: 'Personel kaydı', slides: 'Slayt' }
const verbs = { insert: 'ekledi', update: 'düzenledi', delete: 'sildi' }
const legacyCaseActions = {
  created: 'insert', edited: 'update', updated: 'update', approved: 'approve',
  rejected: 'reject', issue_reported: 'report', status_changed: 'status',
}

function describe(entry) {
  const { entity, action } = entry
  if (entity === 'case_files') return caseLabels[action]
  if (entity === 'comments') return commentLabels[action]
  if (entity === 'users') return userLabels[action]
  return [entities[entity], verbs[action]].filter(Boolean).join(' ') || 'İşlem yaptı'
}

function olderActivity(profileId, files, comments, startedAt) {
  const cutoff = startedAt ? Date.parse(startedAt) : Infinity
  const beforeRollout = (at) => Number.isFinite(Date.parse(at)) && Date.parse(at) < cutoff
  const entries = files.flatMap((file) => {
    const label = [file.caseId, file.title].filter(Boolean).join(' · ')
    const history = Array.isArray(file.activityHistory) ? file.activityHistory : []
    const ownHistory = history.flatMap((entry, index) => {
      const action = legacyCaseActions[entry.type]
      if (!action || String(entry.actorId) !== profileId || !beforeRollout(entry.at)) return []
      if (action === 'status' && index && history[index - 1].at === entry.at &&
        ['approved', 'rejected', 'issue_reported'].includes(history[index - 1].type)) return []
      return [{ id: `old-case-${file.id}-${index}`, entity: 'case_files', entityId: file.id, action, label, at: entry.at }]
    })
    const createdAt = file.createdAt || file.date
    if (String(file.profil_id) === profileId && !history.some((entry) => entry.type === 'created') && beforeRollout(createdAt)) {
      ownHistory.push({ id: `old-case-${file.id}`, entity: 'case_files', entityId: file.id, action: 'insert', label, at: createdAt })
    }
    return ownHistory
  })
  for (const comment of comments) {
    if (String(comment.author_id) !== profileId || !beforeRollout(comment.created_at)) continue
    const kind = ['like', 'announcement'].includes(comment.type) ? comment.type : 'comment'
    entries.push({ id: `old-comment-${comment.id}`, entity: 'comments', action: `insert_${kind}`, label: comment.comment?.slice(0, 180), at: comment.created_at })
  }
  return entries.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

export default function ProfileHistory({ profileId, files, comments, onOpenCaseFile }) {
  const [result, setResult] = useState({ items: [], nextCursor: null, startedAt: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [before, setBefore] = useState(null)
  const [limit, setLimit] = useState(30)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const query = before ? `?before=${encodeURIComponent(before)}` : ''
    apiRequest(`/profile-history/${encodeURIComponent(profileId)}${query}`, { signal: controller.signal })
      .then((page) => {
        if (!controller.signal.aborted) setResult((current) => ({ ...page, items: before ? [...current.items, ...page.items] : page.items }))
      })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [profileId, before, retry])

  const older = result.nextCursor ? [] : olderActivity(profileId, files, comments, result.startedAt)
  const entries = [...result.items, ...older.slice(0, limit)]
  const filesById = new Map(files.map((file) => [String(file.id), file]))

  return <section className="workspace-card profile-section">
    <h2><Clock3 />Hizmet geçmişi</h2>
    {error && <div className="profile-panel-message">
      <p role="alert">Güncel hizmet geçmişi yüklenemedi. {error}</p>
      <button type="button" className="workspace-button" onClick={() => setRetry((value) => value + 1)}>Tekrar dene</button>
    </div>}
    {!entries.length && <p className="profile-panel-message">{loading ? 'Hizmet geçmişi yükleniyor…' : 'Görüntülenebilecek hizmet kaydı yok.'}</p>}
    <ol className="profile-timeline">
      {entries.map((entry) => {
        const file = entry.entity === 'case_files' && filesById.get(String(entry.entityId))
        return <li key={entry.id}>
          <span className="profile-timeline-marker" />
          <div><strong>{describe(entry)}</strong>{entry.label && (file
            ? <button type="button" onClick={() => onOpenCaseFile(file)}>{entry.label}</button>
            : <p>{entry.label}</p>)}</div>
          <time dateTime={entry.at}>{formatTurkeyDateTime(entry.at)}</time>
        </li>
      })}
    </ol>
    {result.nextCursor ? <button type="button" className="workspace-button" disabled={loading}
      onClick={() => setBefore(result.nextCursor)}>{loading ? 'Yükleniyor…' : 'Daha fazla kayıt'}</button>
      : older.length > limit && <button type="button" className="workspace-button" onClick={() => setLimit(limit + 30)}>Daha fazla kayıt</button>}
  </section>
}
