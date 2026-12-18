import { useMemo, useState } from 'react'
import { Archive, Eye, Loader2, RefreshCw, Search, Trash2, Check, MessageSquareWarning, X, Ban } from 'lucide-react'
import { STATUS_OPTIONS } from '../constants'
import { useRecordCards } from '../lib/useRecordCards'

const statusClass = {
  AÇIK: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  KAPALI: 'border-red-400/30 bg-red-400/10 text-red-300',
  'SORUŞTURMA SÜRÜYOR': 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  'ONAY BEKLİYOR': 'border-sky-400/30 bg-sky-400/10 text-sky-300',
  'SORUN BİLDİRİLDİ': 'border-orange-400/30 bg-orange-400/10 text-orange-300',
  REDDEDİLDİ: 'border-red-400/30 bg-red-400/10 text-red-300',
}

export default function ArchivePanel({ files, loading, error, onRefresh, onOpen, onDelete, onStatusChange, onAction, deletingId, updatingId, isAdmin, canChangeStatus, canApprove }) {
  const showCards = useRecordCards()
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [reason, setReason] = useState('')
  const [modalError, setModalError] = useState('')
  const filteredFiles = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('tr-TR')
    return query ? files.filter((file) => [file.suspectName, file.officerName, file.caseId, file.title].some((value) => String(value || '').toLocaleLowerCase('tr-TR').includes(query))) : files
  }, [files, search])
  const closeModal = () => { setModal(null); setReason(''); setModalError('') }
  const openModal = (action, file) => { setReason(''); setModalError(''); setModal({ action, file }) }
  const submitAction = async (event) => {
    event.preventDefault()
    if (modal?.action === 'issue' && !reason.trim()) { setModalError('Lütfen bildirilecek sorunu açıklayın.'); return }
    const ok = await onAction(modal.file, modal.action, reason)
    if (ok) closeModal()
  }
  const actionLabels = { reject: 'Dosya reddedilecek ve kırmızı ret mührü eklenecek.', issue: 'Sorun bildirimi dosya sahibine iletilecek. Düzeltme sonrası dosya yeniden onaya açılacak.' }


  function renderStatus(file) {
    const statusTone = statusClass[file.status] || 'border-slate-600 bg-slate-800 text-slate-300'
    const pillClass = `rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusTone}`
    if (canChangeStatus && !file.rejected && file.status !== 'SORUN BİLDİRİLDİ') {
      return (
        <select aria-label={`${file.caseId || 'Dosya'} durum etiketi`} value={file.status || STATUS_OPTIONS[0].value}
          onChange={(event) => onStatusChange(file, event.target.value)} disabled={updatingId === file.id}
          className={`archive-status cursor-pointer appearance-none outline-none disabled:opacity-50 ${pillClass}`}>
          {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value} className="bg-slate-950 text-slate-100">{option.label}</option>)}
        </select>
      )
    }
    return <span className={`inline-flex ${pillClass}`}>{file.rejected ? 'REDDEDİLDİ' : file.status || '—'}</span>
  }

  function renderActions(file) {
    const updating = updatingId === file.id
    return (
      <div className="archive-actions">
        <button type="button" onClick={() => onOpen(file)} className="workspace-button workspace-button-small">
          <Eye className="h-3.5 w-3.5" /> İncele
        </button>
        {canApprove && <>
          <button type="button" onClick={() => onAction(file, 'approve')} disabled={updating || Boolean(file.amirApproval) || Boolean(file.rejected)}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40">
            <Check className="h-3.5 w-3.5" />{file.amirApproval ? 'Onaylandı' : 'Onayla'}
          </button>
          <button type="button" onClick={() => openModal('issue', file)} disabled={updating}
            className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-40">
            <MessageSquareWarning className="h-3.5 w-3.5" />Sorun Bildir
          </button>
          <button type="button" onClick={() => openModal('reject', file)} disabled={updating || Boolean(file.rejected) || Boolean(file.amirApproval)}
            className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-40">
            <Ban className="h-3.5 w-3.5" />Reddet
          </button>
        </>}
        {isAdmin && <button type="button" onClick={() => onDelete(file)} disabled={deletingId === file.id}
          className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 disabled:opacity-50">
          {deletingId === file.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Sil
        </button>}
      </div>
    )
  }
  return <main className="workspace-page archive-page">
    <header className="workspace-card workspace-header"><div><h1 className="workspace-title">Arşiv</h1><p className="mt-1 text-sm text-slate-400">{filteredFiles.length} dosya listeleniyor.</p></div><button onClick={onRefresh} disabled={loading} className="workspace-button"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Yenile</button></header>
    <div className="workspace-card workspace-toolbar"><div className="max-w-xl"><label htmlFor="suspect-search" className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">Dosya, şüpheli veya memur ara</label><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input id="suspect-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Dosya no, şüpheli adı…" className="workspace-input w-full py-2.5 pl-10 pr-3 text-sm" /></div></div></div>
    {loading ? (
      <div className="workspace-card grid min-h-52 place-items-center"><Loader2 className="workspace-accent h-7 w-7 animate-spin" /></div>
    ) : error ? (
      <div className="rounded-lg border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{error}</div>
    ) : !filteredFiles.length ? (
      <div className="workspace-card grid min-h-52 place-content-center justify-items-center gap-2 p-6 text-center">
        <Archive className="h-9 w-9 text-slate-500" />
        <p className="mt-3 text-slate-300">{files.length ? 'Aramanızla eşleşen dosya yok.' : 'Henüz kayıtlı dosya bulunmuyor.'}</p>
      </div>
    ) : showCards ? (
      <ul className="workspace-records" aria-label="Dosya arşivi">
        {filteredFiles.map((file) => (
          <li className="workspace-card workspace-record" key={file.id}>
            <p className="workspace-accent font-mono text-xs">{file.caseId || 'Dosya numarası yok'}</p>
            <h2 className="workspace-record-title">{file.title || file.documentType || 'Dosya'}</h2>
            <dl className="workspace-record-details">
              {file.title && file.documentType && <div><dt>Belge türü</dt><dd>{file.documentType}</dd></div>}
              <div><dt>Şüpheli</dt><dd>{file.suspectName || '—'}</dd></div>
              <div><dt>Memur</dt><dd>{file.officerName || '—'}</dd></div>
              <div><dt>Tarih</dt><dd>{file.date || '—'}</dd></div>
              <div className="workspace-record-status"><dt>Durum</dt><dd>{renderStatus(file)}</dd></div>
            </dl>
            {renderActions(file)}
          </li>
        ))}
      </ul>
    ) : (
      <div className="workspace-card workspace-table archive-table-shell">
        <div className="workspace-table-scroll" tabIndex={0} role="region" aria-label="Dosya arşivi">
          <table className="w-full min-w-[1120px] text-left text-sm">
            <thead className="text-xs">
              <tr>{['Dosya No', 'Belge Türü', 'Şüpheli', 'Memur', 'Tarih', 'Durum', 'İşlemler'].map((label) =>
                <th key={label} scope="col" className="px-5 py-4 last:text-right">{label}</th>
              )}</tr>
            </thead>
            <tbody>
              {filteredFiles.map((file) => (
                <tr key={file.id}>
                  <td className="px-5 py-4 workspace-accent font-mono text-xs">{file.caseId || '—'}</td>
                  <td className="px-5 py-4 text-slate-200">{file.documentType || '—'}</td>
                  <td className="px-5 py-4 text-slate-300">{file.suspectName || '—'}</td>
                  <td className="px-5 py-4 text-slate-300">{file.officerName || '—'}</td>
                  <td className="px-5 py-4 text-slate-400">{file.date || '—'}</td>
                  <td className="px-5 py-4">{renderStatus(file)}</td>
                  <td className="px-5 py-4">{renderActions(file)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
    {modal && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal() }}><section role="dialog" aria-modal="true" aria-labelledby="file-action-title" className="workspace-dialog my-auto w-full max-w-lg p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-sky-300">{modal.file.caseId || 'Dosya'}</p><h3 id="file-action-title" className="mt-1 text-xl font-bold text-white">{modal.action === 'reject' ? 'Dosyayı reddet' : 'Sorun bildir'}</h3></div><button type="button" onClick={closeModal} aria-label="Pencereyi kapat" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"><X className="h-5 w-5" /></button></div><form onSubmit={submitAction} className="mt-4 space-y-4"><p className="text-sm leading-6 text-slate-300">{actionLabels[modal.action]}</p><label className="block text-sm font-semibold text-slate-300">{modal.action === 'reject' ? 'Ret gerekçesi (isteğe bağlı)' : 'Sorunun açıklaması'}<textarea autoFocus rows={4} value={reason} onChange={(event) => { setReason(event.target.value); setModalError('') }} placeholder={modal.action === 'reject' ? 'Ret nedenini yazın…' : 'Dosyada düzeltilmesi gereken sorunu açıklayın…'} className="workspace-input mt-2 w-full resize-y px-3 py-2.5 text-sm" /></label>{modalError && <p role="alert" className="text-sm text-red-300">{modalError}</p>}<p className="font-semibold text-white">{modal.action === 'reject' ? 'Bu dosyayı reddetmek istediğinizden emin misiniz?' : 'Sorun bildirimini göndermek istiyor musunuz?'}</p><div className="flex justify-end gap-2"><button type="button" onClick={closeModal} className="workspace-button">İptal</button><button type="submit" disabled={updatingId === modal.file.id} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 ${modal.action === 'reject' ? 'bg-red-700 hover:bg-red-600' : 'bg-amber-700 hover:bg-amber-600'}`}>{updatingId === modal.file.id && <Loader2 className="h-4 w-4 animate-spin" />}{modal.action === 'reject' ? 'Evet, reddet' : 'Evet, bildir'}</button></div></form></section></div>}
  </main>
}
