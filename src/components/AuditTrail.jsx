import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { can } from '../auth.jsx'
import { monthlyRoots } from '../lib/ledger.js'
import { monthLabel, short } from '../lib/format.js'

const when = (t) => {
  const d = new Date(t)
  return Number.isNaN(d.getTime()) ? t : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function AuditTrail() {
  const { ws, actions, user, config } = useOutletContext()
  const check = ws.check
  const [all, setAll] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const roots = useMemo(() => monthlyRoots(ws.ledger), [ws.ledger])
  const rows = [...ws.ledger].reverse()
  const shown = all ? rows : rows.slice(0, 12)
  const demo = config.demoMode && can(user, 'admin')

  const recheck = async () => {
    setBusy(true)
    await actions.reload()
    setBusy(false)
    actions.toast('Chain checked again on the server.')
  }

  const signOff = async (e) => {
    e.preventDefault()
    if (await actions.signOff(note)) setNote('')
  }

  return (
    <section>
      <h1>{check.ok ? 'Every record matches the ledger' : 'Stored data no longer matches the ledger'}</h1>
      <p className="lede">
        Each save is fingerprinted with SHA-256 and linked to the record before it. Change one stored number, or one past
        record, and the server's check fails.
      </p>

      <div className={'status ' + (check.ok ? 'ok' : 'bad')}>
        <div>
          <strong>{check.ok ? 'Chain verified' : `${check.issues.length} issue${check.issues.length > 1 ? 's' : ''} found`}</strong>
          <span>
            {ws.ledger.length} records · chain head {short(check.head)} · checked {check.checkedAt}
          </span>
          {!check.ok && (
            <ul>
              {check.issues.map((i, n) => (
                <li key={n}>
                  {i.plantId ? `Plant ${i.plantId}, ${monthLabel(i.month)}: ` : ''}
                  {i.text}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="row">
          <button className="primary" onClick={recheck} disabled={busy}>
            {busy ? 'Checking…' : 'Verify now'}
          </button>
          {demo &&
            (check.ok ? (
              <button onClick={actions.tamper}>Simulate tampering</button>
            ) : (
              <button onClick={actions.restore}>Restore verified data</button>
            ))}
        </div>
      </div>

      {can(user, 'signoff') && (
        <form className="panel signoff" onSubmit={signOff}>
          <h2>Record a verification</h2>
          <p className="note">Saves the current check result and chain head with your name, as evidence for the compliance report.</p>
          <label>
            Note (optional)
            <input id="signoff-note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Checked against plant meter logs for Q2" />
          </label>
          <button className="primary">Record verification</button>
        </form>
      )}

      <div className="split wide-left">
        <div className="panel">
          <h2>Ledger records, newest first</h2>
          <div className="scroll">
            <table className="ledger">
              <thead>
                <tr>
                  <th className="name">#</th>
                  <th>Recorded</th>
                  <th>Entry</th>
                  <th>Action</th>
                  <th>By</th>
                  <th>Data hash</th>
                  <th>Record hash</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.index}>
                    <td className="name">{r.index}</td>
                    <td>{when(r.time)}</td>
                    <td>
                      Plant {r.plantId}, {monthLabel(r.month)}
                    </td>
                    <td>{r.action}</td>
                    <td>{r.user || '—'}</td>
                    <td>
                      <code title={r.dataHash}>{short(r.dataHash)}</code>
                    </td>
                    <td>
                      <code title={r.hash}>{short(r.hash)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && <p className="note">No records yet. They appear as soon as plant data is saved.</p>}
          {rows.length > 12 && (
            <button className="link" onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${rows.length} records`}
            </button>
          )}
        </div>

        <div className="panel">
          <h2>Monthly roots for anchoring</h2>
          <p className="note">
            One Merkle root per month covers every plant's latest data. The next step is to write each root to a
            permissioned blockchain so history cannot be rewritten.
          </p>
          <ul className="roots">
            {[...roots].reverse().map((r) => (
              <li key={r.month}>
                <span>{monthLabel(r.month)}</span>
                <code title={r.root}>{short(r.root)}</code>
                <small>{r.leaves} entries</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
