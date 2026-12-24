import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { creditValueINR } from '../lib/calc.js'
import { fyLabel, inr, monthLabel, num, short } from '../lib/format.js'

export default function Report() {
  const { ws, stats: all } = useOutletContext()
  const stats = all.filter((x) => x.months.length)
  const check = ws.check
  const org = ws.org
  const [msg, setMsg] = useState('')
  const months = [...new Set(stats.flatMap((x) => x.months))].sort()
  const period = months.length ? `${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}` : 'no data yet'
  const net = stats.reduce((a, x) => a + x.credits, 0)
  const lastSignOff = ws.verifications[0]

  const text = [
    `GHG emissions intensity compliance summary`,
    `${org.name} · ${fyLabel()} · data for ${period}`,
    '',
    ...stats.map(
      (x) =>
        `${x.plant.name}${x.plant.state ? ` (${x.plant.state})` : ''}: production ${num(x.cement)} t, emissions ${num(x.total)} tCO2e, intensity ${num(x.intensity, 4)} vs target ${num(x.plant.target, 4)}, projected ${x.credits >= 0 ? 'surplus' : 'shortfall'} ${num(Math.abs(x.credits))} credits.`,
    ),
    '',
    `Net projected position: ${net >= 0 ? '+' : ''}${num(net)} credits (${inr(creditValueINR(net, org.priceUSD, org.inrPerUSD))} at $${org.priceUSD}/t).`,
    `Audit trail: ${check.ok ? 'verified' : 'issues found'}, ${ws.ledger.length} records, chain head ${check.head}.`,
    lastSignOff ? `Last verification: ${lastSignOff.ok ? 'passed' : 'failed'} by ${lastSignOff.by || 'a former user'} on ${new Date(lastSignOff.at).toLocaleDateString('en-IN')}.` : 'No verification recorded yet.',
  ].join('\n')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setMsg('Report copied as plain text.')
    } catch {
      setMsg('Copying is blocked here. Select the summary text below and copy it.')
    }
  }

  return (
    <section className="report">
      <div className="report-head">
        <div>
          <h1>Compliance summary</h1>
          <p className="lede">
            {org.name} · {fyLabel()} · data for {period}
          </p>
        </div>
        <button className="primary" onClick={copy}>
          Copy report
        </button>
      </div>
      {msg && <p className="note">{msg}</p>}

      <div className="panel">
        <div className="scroll">
          <table className="data">
            <thead>
              <tr>
                <th className="name">Plant</th>
                <th className="r">Cement (t)</th>
                <th className="r">Emissions (tCO₂e)</th>
                <th className="r">Intensity</th>
                <th className="r">Target</th>
                <th className="r">Projected credits</th>
                <th>Position</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((x) => (
                <tr key={x.plant.id}>
                  <td className="name">
                    {x.plant.name}
                    {x.plant.state ? `, ${x.plant.state}` : ''}
                  </td>
                  <td className="r">{num(x.cement)}</td>
                  <td className="r">{num(x.total)}</td>
                  <td className="r">{num(x.intensity, 4)}</td>
                  <td className="r">{num(x.plant.target, 4)}</td>
                  <td className={'r ' + (x.credits < 0 ? 'neg' : 'pos')}>{(x.credits >= 0 ? '+' : '') + num(x.credits)}</td>
                  <td>{x.credits >= 0 ? 'Earns credits' : 'Must buy credits'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!stats.length && <p className="note">No plant data yet.</p>}
      </div>

      <div className="split">
        <div className="panel">
          <h2>Evidence for the verifier</h2>
          <ul className="plain">
            <li>
              Audit trail: <b>{check.ok ? 'verified' : 'issues found'}</b>, {ws.ledger.length} hash-linked records
            </li>
            <li>
              Chain head: <code>{check.head}</code>
            </li>
            <li>
              Emission factors (tCO₂ per unit): coal {org.factors.coal}, petcoke {org.factors.petcoke}, diesel {org.factors.diesel}, grid{' '}
              {org.factors.grid}, clinker process {org.factors.process}
            </li>
            <li>Method: intensity = total emissions ÷ cement produced; full-year projection from the year-to-date monthly average</li>
          </ul>

          <h3>Verification sign-offs</h3>
          {ws.verifications.length ? (
            <ul className="roots">
              {ws.verifications.map((v) => (
                <li key={v.id}>
                  <span>{new Date(v.at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
                  <span>
                    <b className={v.ok ? '' : 'neg'}>{v.ok ? 'Passed' : 'Failed'}</b> · {v.by || 'Former user'} · {v.records} records · head{' '}
                    <code>{short(v.head)}</code>
                  </span>
                  {v.note && <small>{v.note}</small>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="note">No verification recorded yet. Verifiers and admins record one from the Audit trail.</p>
          )}
        </div>
        <div className="panel">
          <h2>Summary text</h2>
          <pre className="summary">{text}</pre>
        </div>
      </div>
    </section>
  )
}
