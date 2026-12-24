import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../api.js'
import { ROLE_LABELS, useAuth } from '../auth.jsx'

export default function Account() {
  const { user, actions } = useOutletContext()
  const { refresh } = useAuth()
  const [pw, setPw] = useState({ current: '', next: '' })
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api('/auth/password', { method: 'POST', body: pw })
      setPw({ current: '', next: '' })
      await refresh()
      actions.toast('Password updated.')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h1>Your account</h1>
      <p className="lede">
        {user.name} · {user.email} · {ROLE_LABELS[user.role]}
        {user.google ? ' · Google sign-in linked' : ''}
      </p>
      <form className="panel form narrow" onSubmit={submit}>
        <h2>{user.hasPassword ? 'Change password' : 'Set a password'}</h2>
        {!user.hasPassword && <p className="note">You sign in with Google. A password lets you sign in with email too.</p>}
        {user.hasPassword && (
          <label>
            Current password
            <input id="pw-current" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          </label>
        )}
        <label>
          New password
          <input id="pw-next" type="password" autoComplete="new-password" minLength={10} required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
          <small>At least 10 characters.</small>
        </label>
        {error && <p className="err">{error}</p>}
        <button className="primary">Save password</button>
      </form>
    </section>
  )
}
