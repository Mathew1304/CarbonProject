import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { FIELDS } from '../data/sample.js'
import { can } from '../auth.jsx'
import { key } from '../lib/calc.js'
import { monthLabel, num } from '../lib/format.js'

const empty = () => Object.fromEntries([['month', ''], ...FIELDS.map(([k]) => [k, ''])])

export default function DataEntry() {
  const { plants, stats, entries, actions, user, lastSave } = useOutletContext()
  const [plantId, setPlantId] = useState(plants[0]?.id)
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [csv, setCsv] = useState('')
  const [csvMsg, setCsvMsg] = useState('')
  const editable = can(user, 'edit')

  if (!plants.length)
    return (
      <section className="empty">
        <h1>No plants yet</h1>
        <p className="lede">An admin adds plants and their targets in Settings before monthly data can be entered.</p>
        {can(user, 'admin') && (
          <Link className="btn primary big" to="/app/settings">
            Add a plant
          </Link>
        )}
      </section>
    )

  const s = stats.find((x) => x.plant.id === plantId) || stats[0]
  const template =
    'plant,month,cement_t,clinker_t,coal_t,petcoke_t,diesel_kl,grid_mwh\n' + `${plants[0].id},2026-12,158000,107400,12100,3000,63,11380`

  const edit = (month) => {
    const e = entries[key(s.plant.id, month)]
    setForm({ month, ...Object.fromEntries(FIELDS.map(([k]) => [k, String(e[k])])) })
    setError('')
    document.getElementById('f-month')?.focus()
  }

  const submit = async (ev) => {
    ev.preventDefault()
    if (!/^\d{4}-\d{2}$/.test(form.month)) return setError('Choose the month this data covers.')
    const values = {}
    for (const [k, label] of FIELDS) {
      const v = Number(form[k])
      if (form[k] === '' || !Number.isFinite(v) || v < 0) return setError(`${label} must be a number of zero or more.`)
      values[k] = v
    }
    if (!values.cement) return setError('Cement produced must be more than zero.')
    setBusy(true)
    const ok = await actions.saveEntry(s.plant.id, form.month, values)
    setBusy(false)
    if (ok) {
      setForm(empty())
      setError('')
    }
  }

  const importCsv = async () => {
    const lines = csv.trim().split(/\r?\n/).filter(Boolean)
    const rows = []
    const bad = []
    lines.forEach((line, i) => {
      const c = line.split(',').map((x) => x.trim())
      if (i === 0 && /plant/i.test(c[0])) return
      const p = plants.find((x) => x.id === c[0]?.toUpperCase())
      const nums = c.slice(2, 8).map(Number)
      if (!p || !/^\d{4}-\d{2}$/.test(c[1] || '') || nums.length < 6 || nums.some((n) => !Number.isFinite(n) || n < 0) || !nums[0]) {
        bad.push(i + 1)
        return
      }
      rows.push({ plant: p.id, month: c[1], values: Object.fromEntries(FIELDS.map(([k], j) => [k, nums[j]])) })
    })
    if (!rows.length && !bad.length) return setCsvMsg('Paste some rows first.')
    if (bad.length) return setCsvMsg(`Nothing imported. Check line${bad.length > 1 ? 's' : ''} ${bad.join(', ')}: plant code, month (YYYY-MM) and six numbers.`)
    if (await actions.importRows(rows)) {
      setCsv('')
      setCsvMsg(`${rows.length} row${rows.length === 1 ? '' : 's'} imported.`)
    }
  }

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(template)
      setCsvMsg('Template copied.')
    } catch {
      setCsv(template)
      setCsvMsg('Copying is blocked here, so the template is in the box instead.')
    }
  }

  return (
    <section>
      <h1>Plant data</h1>
      <p className="lede">
        {editable
          ? 'Enter or correct monthly figures. Every save writes a new, hash-linked record to the audit trail with your name.'
          : 'You can read all plant data. Editors and admins can change it.'}
      </p>

      <div className="seg big" role="tablist" aria-label="Plant">
        {plants.map((p) => (
          <button key={p.id} role="tab" aria-selected={p.id === s.plant.id} onClick={() => setPlantId(p.id)}>
            {p.name}
          </button>
        ))}
      </div>

      <div className={editable ? 'split wide-left' : ''}>
        <div className="panel">
          <h2>
            {s.plant.name}
            {s.plant.state ? ` · ${s.plant.state}` : ''} · target {num(s.plant.target, 3)}
          </h2>
          {s.monthly.length ? (
            <div className="scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th className="name">Month</th>
                    {FIELDS.map(([k, label, unit]) => (
                      <th key={k} className="r">
                        {label.replace(/ (produced|burned|used)$/, '')} ({unit})
                      </th>
                    ))}
                    <th className="r">Intensity</th>
                    {editable && <th />}
                  </tr>
                </thead>
                <tbody>
                  {[...s.monthly].reverse().map((m) => {
                    const e = entries[key(s.plant.id, m.month)]
                    return (
                      <tr key={m.month}>
                        <td className="name">{monthLabel(m.month)}</td>
                        {FIELDS.map(([k]) => (
                          <td key={k} className="r">
                            {num(e[k])}
                          </td>
                        ))}
                        <td className={'r ' + (m.intensity > s.plant.target ? 'neg' : '')}>{num(m.intensity, 3)}</td>
                        {editable && (
                          <td>
                            <button className="small" onClick={() => edit(m.month)}>
                              Edit
                            </button>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="note">No months recorded for this plant yet.</p>
          )}
        </div>

        {editable && (
          <form className="panel form" onSubmit={submit}>
            <h2>{form.month && entries[key(s.plant.id, form.month)] ? `Correct ${monthLabel(form.month)}` : 'Add a month'}</h2>
            <label>
              Month
              <input id="f-month" type="month" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} />
            </label>
            {FIELDS.map(([k, label, unit]) => (
              <label key={k}>
                {label} ({unit})
                <input
                  id={'f-' + k}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
            {error && <p className="err">{error}</p>}
            <div className="row">
              <button type="submit" className="primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save and record'}
              </button>
              <button type="button" onClick={() => (setForm(empty()), setError(''))}>
                Clear
              </button>
            </div>
            <button type="button" className="link" disabled={!lastSave} onClick={actions.undo}>
              {lastSave ? `Undo last save (Plant ${lastSave.code}, ${monthLabel(lastSave.month)})` : 'Undo last save'}
            </button>
          </form>
        )}
      </div>

      {editable && (
        <div className="panel">
          <h2>Import from CSV</h2>
          <p className="note">
            Paste rows exported from your ERP or meter system. Plant codes: {plants.map((p) => p.id).join(', ')}. All rows are
            saved together, or none are.
          </p>
          <textarea id="csv" rows="5" value={csv} placeholder={template} onChange={(e) => setCsv(e.target.value)} aria-label="CSV rows" />
          <div className="row">
            <button className="primary" onClick={importCsv}>
              Import rows
            </button>
            <button onClick={copyTemplate}>Copy template</button>
          </div>
          {csvMsg && <p className="note">{csvMsg}</p>}
        </div>
      )}
    </section>
  )
}
