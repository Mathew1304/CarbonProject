import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../api.js'
import { ROLE_LABELS } from '../auth.jsx'

const ROLE_HELP = {
  admin: 'Everything, including team and settings',
  editor: 'Enter and correct plant data',
  verifier: 'Read-only, can record verifications',
}

const blank = { email: '', name: '', role: 'editor', password: '' }

export default function Users() {
  const { user, actions } = useOutletContext()
  const [users, setUsers] = useState(null)
  const [form, setForm] = useState(blank)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(null)

  const load = useCallback(() => api('/users').then((d) => setUsers(d.users)).catch((e) => setError(e.message)), [])
  useEffect(() => {
    load()
  }, [load])

  const invite = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api('/users', { method: 'POST', body: form })
      actions.toast(`${form.name} added. ${form.password ? 'Share the temporary password with them privately.' : 'They can sign in with Google using that email.'}`)
      setForm(blank)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const changeRole = async (id, role) => {
    try {
      await api(`/users/${id}`, { method: 'PATCH', body: { role } })
      actions.toast('Role updated.')
    } catch (err) {
      actions.toast(err.message)
    }
    load()
  }

  const remove = async (u) => {
    setConfirm(null)
    try {
      await api(`/users/${u.id}`, { method: 'DELETE' })
      actions.toast(`${u.name} removed. Their past ledger records keep their entries.`)
    } catch (err) {
      actions.toast(err.message)
    }
    load()
  }

  return (
    <section>
      <h1>Team</h1>
      <p className="lede">Invite colleagues and choose what each can do. Role changes apply at their next click.</p>

      <div className="split wide-left">
        <div className="panel">
          <h2>{users ? `${users.length} member${users.length === 1 ? '' : 's'}` : 'Members'}</h2>
          <div className="scroll">
            <table className="data">
              <thead>
                <tr>
                  <th className="name">Name</th>
                  <th>Sign-in</th>
                  <th>Role</th>
                  <th>Last sign-in</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(users || []).map((u) => (
                  <tr key={u.id}>
                    <td className="name">
                      {u.name}
                      <small>{u.email}</small>
                    </td>
                    <td>{[u.has_password && 'Password', u.google && 'Google'].filter(Boolean).join(', ') || 'Google (not yet used)'}</td>
                    <td>
                      <select
                        id={'role-' + u.id}
                        aria-label={`Role for ${u.name}`}
                        value={u.role}
                        disabled={u.id === user.id}
                        onChange={(e) => changeRole(u.id, e.target.value)}
                      >
                        {Object.entries(ROLE_LABELS).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : 'Never'}</td>
                    <td>
                      {u.id !== user.id &&
                        (confirm === u.id ? (
                          <span className="row-tight">
                            <button className="small danger" onClick={() => remove(u)}>
                              Remove
                            </button>
                            <button className="small" onClick={() => setConfirm(null)}>
                              Keep
                            </button>
                          </span>
                        ) : (
                          <button className="small" onClick={() => setConfirm(u.id)}>
                            Remove…
                          </button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!users && !error && <p className="note">Loading…</p>}
        </div>

        <form className="panel form" onSubmit={invite}>
          <h2>Invite a colleague</h2>
          <label>
            Name
            <input id="inv-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label>
            Email
            <input id="inv-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <fieldset className="roles-pick">
            <legend>Role</legend>
            {Object.entries(ROLE_LABELS).map(([v, l]) => (
              <label key={v} className="check">
                <input type="radio" name="inv-role" id={'inv-role-' + v} checked={form.role === v} onChange={() => setForm({ ...form, role: v })} />
                <span>
                  <b>{l}</b> <small>{ROLE_HELP[v]}</small>
                </span>
              </label>
            ))}
          </fieldset>
          <label>
            Temporary password (optional)
            <input id="inv-password" type="text" autoComplete="off" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <small>Leave empty if they will sign in with Google. Otherwise at least 10 characters; they can change it under their account.</small>
          </label>
          {error && <p className="err">{error}</p>}
          <button className="primary">Add to team</button>
        </form>
      </div>
    </section>
  )
}
