import { useState } from 'react'
import { CircleAlert, Loader2, LockKeyhole, LogIn, Star, UserRound } from 'lucide-react'
import RiceBadge from './RiceBadge'

function LoginField({ icon: Icon, label, ...input }) {
  return <label className="auth-field">
    <Icon aria-hidden="true" />
    <span className="sr-only">{label}</span>
    <input className="workspace-input" placeholder={label} required {...input} />
  </label>
}

export default function LoginScreen({ onLogin, busy, error }) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    await onLogin({ firstName: firstName.trim(), lastName: lastName.trim(), password })
  }

  return (
    <main className="auth-screen">
      <div className="auth-vignette" aria-hidden="true" />
      <section className="workspace-card auth-card" aria-labelledby="login-title">
        <header className="auth-heading">
          <div aria-hidden="true"><RiceBadge className="auth-badge" /></div>
          <h1 id="login-title">WYBE-LSPD</h1>
          <p>Los Santos Polis Departmanı</p>
          <div className="auth-divider" aria-hidden="true"><Star /></div>
        </header>
        <form className="auth-form" aria-label="Giriş" onSubmit={submit} aria-busy={busy}>
          <LoginField icon={UserRound} label="Ad" name="firstName" autoComplete="given-name"
            value={firstName} onChange={(event) => setFirstName(event.target.value)} />
          <LoginField icon={UserRound} label="Soyad" name="lastName" autoComplete="family-name"
            value={lastName} onChange={(event) => setLastName(event.target.value)} />
          <LoginField icon={LockKeyhole} label="Şifre" name="password" type="password" autoComplete="current-password"
            value={password} onChange={(event) => setPassword(event.target.value)} />
          {error && <p className="auth-error" role="alert"><CircleAlert size={16} aria-hidden="true" />{error}</p>}
          <button className="workspace-button workspace-button-primary auth-submit" type="submit" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <LogIn aria-hidden="true" />}
            {busy ? 'Giriş doğrulanıyor…' : 'Giriş yap'}
          </button>
        </form>
      </section>
    </main>
  )
}
