import { useState } from 'react'
import { ArrowRight, CircleAlert, Loader2 } from 'lucide-react'
import RiceBadge from './RiceBadge'
import { TextField } from './ui/Inputs'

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
      <section className="workspace-card auth-card" aria-labelledby="login-title">
        <div className="auth-identity">
          <RiceBadge className="auth-badge" />
          <p aria-hidden="true">WYBE-LSPD</p>
        </div>
        <div className="auth-entry">
          <header className="auth-heading">
            <h1 id="login-title" className="workspace-title">Giriş</h1>
            <p>Departman hesabınızla giriş yapın.</p>
          </header>
          <form className="auth-form" onSubmit={submit} aria-busy={busy}>
            <div className="auth-name-fields">
              <TextField id="login-first-name" label="Ad" name="firstName" required autoComplete="given-name"
                value={firstName} onChange={(event) => setFirstName(event.target.value)} />
              <TextField id="login-last-name" label="Soyad" name="lastName" required autoComplete="family-name"
                value={lastName} onChange={(event) => setLastName(event.target.value)} />
            </div>
            <TextField id="login-password" label="Şifre" name="password" required type="password" autoComplete="current-password"
              value={password} onChange={(event) => setPassword(event.target.value)} />
            {error && <p className="auth-error" role="alert"><CircleAlert size={16} aria-hidden="true" />{error}</p>}
            <button className="workspace-button workspace-button-primary auth-submit" type="submit" disabled={busy}>
              <span>{busy ? 'Giriş doğrulanıyor…' : 'Giriş yap'}</span>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}
