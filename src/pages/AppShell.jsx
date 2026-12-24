import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { can, ROLE_LABELS, useAuth } from '../auth.jsx'
import { plantStats } from '../lib/calc.js'
import { fyLabel } from '../lib/format.js'
import Logo from '../components/Logo.jsx'

// Signed-in area: loads the organization's workspace and shares it with every screen through <Outlet context>.
export default function AppShell() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [ws, setWs] = useState(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [lastSave, setLastSave] = useState(null)

  const reload = useCallback(async () => {
    try {
      setWs(await api('/workspace'))
      setError('')
    } catch (e) {
      if (e.status === 401) return auth.logout()
      setError(e.message)
    }
  }, [auth])

  useEffect(() => {
    reload()
    // reload is stable enough for a one-time load; re-running on auth changes is not wanted here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4500)
    return () => clearTimeout(t)
  }, [toast])

  // Plants keyed by code, the identifier the ledger and calculations use.
  const derived = useMemo(() => {
    if (!ws) return null
    const plants = ws.plants.map((p) => ({ id: p.code, uuid: p.id, name: p.name, state: p.state, target: p.target }))
    const entries = Object.fromEntries(
      ws.entries.map(({ plant, month, ...v }) => [`${plant}|${month}`, v]),
    )
    const stats = plants.map((p) => plantStats(p, entries, ws.org.factors))
    return { plants, entries, stats }
  }, [ws])

  // Run an API call, refresh the workspace, and report the outcome.
  const run = useCallback(
    async (fn, message) => {
      try {
        const out = await fn()
        await reload()
        if (message) setToast(message)
        return out ?? true
      } catch (e) {
        setToast(e.message)
        return false
      }
    },
    [reload],
  )

  const actions = {
    saveEntry: (code, month, values) =>
      run(async () => {
        await api(`/entries/${encodeURIComponent(code)}/${month}`, { method: 'PUT', body: values })
        setLastSave({ code, month })
      }, 'Saved. A new ledger record was written.'),
    importRows: (rows) => run(() => api('/entries/import', { method: 'POST', body: { rows } }), `Imported ${rows.length} rows.`),
    undo: () =>
      lastSave &&
      run(async () => {
        await api(`/entries/${encodeURIComponent(lastSave.code)}/${lastSave.month}/revert`, { method: 'POST' })
        setLastSave(null)
      }, 'Last change undone. The undo is recorded in the ledger too.'),
    tamper: () => run(() => api('/demo/tamper', { method: 'POST' }), 'One stored coal figure was lowered by 15% directly in the database, without a ledger record.'),
    restore: () => run(() => api('/demo/restore', { method: 'POST' }), 'Stored data restored from the last recorded versions.'),
    signOff: (note) => run(() => api('/verifications', { method: 'POST', body: { note } }), 'Verification recorded.'),
    saveOrg: (org) => run(() => api('/org', { method: 'PUT', body: org }), 'Settings saved.'),
    addPlant: (p) => run(() => api('/plants', { method: 'POST', body: p }), `Plant ${p.code} added.`),
    updatePlant: (uuid, p) => run(() => api(`/plants/${uuid}`, { method: 'PUT', body: p }), 'Plant updated.'),
    toast: setToast,
    reload,
  }

  const logout = async () => {
    await auth.logout()
    navigate('/')
  }

  const links = [
    ['/app', 'Dashboard', true],
    ['/app/data', 'Plant data'],
    ['/app/audit', 'Audit trail'],
    ['/app/report', 'Compliance report'],
    ...(can(auth.user, 'admin') ? [['/app/users', 'Team'], ['/app/settings', 'Settings']] : []),
  ]

  return (
    <>
      <header className="top">
        <div className="wrap topbar">
          <Logo to="/app" />
          <div className="who">
            <span className="co">
              {ws?.org.name || auth.org?.name} · {fyLabel()}
            </span>
            <NavLink to="/app/account" className="me">
              {auth.user.name} <small>{ROLE_LABELS[auth.user.role]}</small>
            </NavLink>
            <button className="small" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
        <nav className="wrap tabs scroll" aria-label="Sections">
          {links.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end}>
              {label}
              {to === '/app/audit' && ws && !ws.check.ok && <span className="dot" aria-label="issues found" />}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="wrap">
        {error && (
          <p className="err" role="alert">
            {error} <button className="link" onClick={reload}>Try again</button>
          </p>
        )}
        {!ws && !error && <p className="loading">Loading your workspace…</p>}
        {ws && <Outlet context={{ ws, ...derived, actions, user: auth.user, config: auth.config, lastSave }} />}
      </main>

      <footer className="wrap foot">
        <span>Emitrace · signed in as {auth.user.email}</span>
      </footer>

      <div className="toast" role="status" aria-live="polite" data-show={toast ? 'y' : 'n'}>
        {toast}
      </div>
    </>
  )
}
