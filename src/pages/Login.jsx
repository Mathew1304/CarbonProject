import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import GoogleButton from '../components/GoogleButton.jsx'
import Logo from '../components/Logo.jsx'

export default function Login() {
  const auth = useAuth()
  const nav = useNavigate()
  const from = useLocation().state?.from || '/app'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (auth.user) return <Navigate to={from} replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await auth.login(email, password)
      nav(from, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const google = async (credential) => {
    setError('')
    try {
      await auth.google(credential)
      nav(from, { replace: true })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="auth-page">
      <Logo />
      <form className="auth-card" onSubmit={submit}>
        <h1>Sign in</h1>
        <label>
          Email
          <input id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <GoogleButton clientId={auth.config.googleClientId} onCredential={google} onError={setError} />
        <p className="note">
          New here? <Link to="/register">Create an organization</Link>. Invited by a colleague? Use the email they invited.
        </p>
      </form>
    </div>
  )
}
