import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import GoogleButton from '../components/GoogleButton.jsx'
import Logo from '../components/Logo.jsx'

export default function Register() {
  const auth = useAuth()
  const nav = useNavigate()
  const [form, setForm] = useState({ orgName: '', name: '', email: '', password: '', sample: true })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  if (auth.user) return <Navigate to="/app" replace />

  const submit = async (e) => {
    e.preventDefault()
    if (form.password.length < 10) return setError('Use at least 10 characters for the password.')
    setBusy(true)
    setError('')
    try {
      await auth.register(form)
      nav('/app', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const google = async (credential) => {
    if (form.orgName.trim().length < 2) return setError('Enter your organization name first, then continue with Google.')
    setError('')
    try {
      await auth.google(credential, { orgName: form.orgName.trim(), sample: form.sample })
      nav('/app', { replace: true })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="auth-page">
      <Logo />
      <form className="auth-card" onSubmit={submit}>
        <h1>Create your organization</h1>
        <p className="note">You will be its first admin, and can invite colleagues afterwards.</p>
        <label>
          Organization name
          <input id="reg-org" required minLength={2} autoComplete="organization" value={form.orgName} onChange={set('orgName')} />
        </label>
        <label>
          Your name
          <input id="reg-name" required autoComplete="name" value={form.name} onChange={set('name')} />
        </label>
        <label>
          Work email
          <input id="reg-email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
        </label>
        <label>
          Password
          <input id="reg-password" type="password" required minLength={10} autoComplete="new-password" value={form.password} onChange={set('password')} />
          <small>At least 10 characters.</small>
        </label>
        <label className="check">
          <input id="reg-sample" type="checkbox" checked={form.sample} onChange={set('sample')} />
          Start with three sample cement plants and eight months of data
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'Creating…' : 'Create organization'}
        </button>
        <GoogleButton clientId={auth.config.googleClientId} onCredential={google} onError={setError} text="signup_with" />
        <p className="note">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  )
}
