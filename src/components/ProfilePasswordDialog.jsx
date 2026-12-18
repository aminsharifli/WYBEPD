import { useId, useRef, useState } from 'react'
import { KeyRound, X } from 'lucide-react'

export default function ProfilePasswordDialog({ onChangePassword }) {
  const dialogRef = useRef(null)
  const title = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function change(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const values = new FormData(form)
    const current = values.get('current')
    const next = values.get('next')
    if (next !== values.get('confirm')) { setError('Yeni şifreler eşleşmiyor.'); return }
    setBusy(true)
    setError('')
    try {
      await onChangePassword(current, next)
      form.reset()
      dialogRef.current.close()
      setNotice('Şifreniz değiştirildi.')
    } catch (cause) {
      setError(cause.message || 'Şifre değiştirilemedi.')
    } finally {
      setBusy(false)
    }
  }

  function open() {
    dialogRef.current.querySelector('form').reset()
    setError('')
    setNotice('')
    dialogRef.current.showModal()
  }

  return <div className="profile-password">
    <button type="button" className="workspace-button" onClick={open} aria-haspopup="dialog"><KeyRound />Şifreyi değiştir</button>
    {notice && <p role="status">{notice}</p>}
    <dialog ref={dialogRef} className="workspace-dialog profile-photo-dialog" aria-labelledby={title}
      onCancel={(event) => { if (busy) event.preventDefault() }}>
      <header><h2 id={title}>Şifreyi değiştir</h2><button type="button" className="workspace-button workspace-icon-button"
        aria-label="Pencereyi kapat" disabled={busy} onClick={() => dialogRef.current.close()}><X /></button></header>
      <form className="profile-photo-form" onSubmit={change} aria-busy={busy}>
        <label>Mevcut şifre<input className="workspace-input" name="current" type="password" autoComplete="current-password" required /></label>
        <label>Yeni şifre<input className="workspace-input" name="next" type="password" autoComplete="new-password" minLength={6} required /></label>
        <label>Yeni şifreyi tekrarla<input className="workspace-input" name="confirm" type="password" autoComplete="new-password" minLength={6} required /></label>
        {error && <p role="alert" className="text-rose-200">{error}</p>}
        <div className="profile-photo-dialog-actions">
          <button type="button" className="workspace-button" disabled={busy} onClick={() => dialogRef.current.close()}>İptal et</button>
          <button className="workspace-button workspace-button-primary" type="submit" disabled={busy}>{busy ? 'Güncelleniyor…' : 'Şifreyi güncelle'}</button>
        </div>
      </form>
    </dialog>
  </div>
}
