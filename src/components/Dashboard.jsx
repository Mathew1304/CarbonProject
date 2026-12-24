import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import IntensityChart from './IntensityChart.jsx'
import { creditValueINR } from '../lib/calc.js'
import { fyLabel, inr, num } from '../lib/format.js'
import { can } from '../auth.jsx'

const SOURCE_LABELS = {
  process: 'Clinker process',
  coal: 'Coal',
  petcoke: 'Petcoke',
  grid: 'Grid electricity',
  diesel: 'Diesel',
}

export default function Dashboard() {
  const { ws, stats: all, user } = useOutletContext()
  const stats = all.filter((x) => x.months.length)
  const [sel, setSel] = useState(() => (stats.find((s) => s.credits < 0) || stats[0])?.plant.id)
  if (!stats.length) return <EmptyState user={user} hasPlants={all.length > 0} />
  const s = stats.find((x) => x.plant.id === sel) || stats[0]
  const check = ws.check
  const state = { priceUSD: ws.org.priceUSD, inrPerUSD: ws.org.inrPerUSD, ledger: ws.ledger }
  const FY_LABEL = fyLabel()

  const cement = stats.reduce((a, x) => a + x.cement, 0)
  const total = stats.reduce((a, x) => a + x.total, 0)
  const projected = stats.reduce((a, x) => a + x.projectedCement, 0)
  const weightedTarget = projected ? stats.reduce((a, x) => a + x.plant.target * x.projectedCement, 0) / projected : 0
  const net = stats.reduce((a, x) => a + x.credits, 0)
  const short = stats.filter((x) => x.credits < 0)
  const value = creditValueINR(net, state.priceUSD, state.inrPerUSD)

  const headline =
    net >= 0
      ? `On track for a net surplus of ${num(Math.round(net / 100) * 100)} carbon credits in ${FY_LABEL}`
      : `On track to be ${num(Math.round(-net / 100) * 100)} carbon credits short in ${FY_LABEL}`

  const parts = Object.entries(s.parts).sort((a, b) => b[1] - a[1])
  const maxPart = parts.length ? parts[0][1] : 1

  return (
    <section className="dash">
      <h1>{headline}</h1>
      <p className="lede">
        {short.length
          ? `${short.map((x) => x.plant.name).join(' and ')} ${short.length > 1 ? 'are' : 'is'} above target and needs action; the other plants are ahead.`
          : 'Every plant is running below its emissions-intensity target.'}{' '}
        Projection uses the year-to-date average production and intensity.
      </p>

      <div className="kpis">
        <div className="kpi">
          <span>Company intensity</span>
          <strong>{num(cement ? total / cement : 0, 3)}</strong>
          <small>tCO₂e per t cement · target {num(weightedTarget, 3)}</small>
        </div>
        <div className="kpi">
          <span>Projected net credits</span>
          <strong className={net < 0 ? 'neg' : ''}>{(net >= 0 ? '+' : '') + num(net)}</strong>
          <small>tCO₂e for the full year</small>
        </div>
        <div className="kpi">
          <span>Estimated value</span>
          <strong className={net < 0 ? 'neg' : ''}>{inr(value)}</strong>
          <small>
            at ${num(state.priceUSD, 1)}/t and ₹{num(state.inrPerUSD)}/$
          </small>
        </div>
        <Link className={'kpi audit ' + (check.ok ? 'ok' : 'bad')} to="/app/audit">
          <span>Audit trail</span>
          <strong>{check.ok ? 'Verified' : 'Tampering found'}</strong>
          <small>{check.ok ? `${state.ledger.length} records, chain intact` : `${check.issues.length} issue${check.issues.length > 1 ? 's' : ''} · review now`}</small>
        </Link>
      </div>

      <div className="split">
        <div className="panel">
          <div className="panel-head">
            <h2>{s.plant.name} intensity by month</h2>
            <div className="seg" role="tablist" aria-label="Plant">
              {stats.map((x) => (
                <button key={x.plant.id} role="tab" aria-selected={x.plant.id === sel} onClick={() => setSel(x.plant.id)}>
                  {x.plant.name}
                </button>
              ))}
            </div>
          </div>
          <IntensityChart monthly={s.monthly} target={s.plant.target} />
          <p className="note">
            Points in pink are months above target. The shaded band is the gap to the target line.
          </p>
        </div>

        <div className="panel">
          <h2>Plants at a glance</h2>
          <table className="plants">
            <thead>
              <tr>
                <th>Plant</th>
                <th className="r">Intensity</th>
                <th className="r">Target</th>
                <th className="r">Credits</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((x) => (
                <tr key={x.plant.id} onClick={() => setSel(x.plant.id)} aria-selected={x.plant.id === sel}>
                  <td>
                    {x.plant.name}
                    <small>{x.plant.state}</small>
                  </td>
                  <td className="r">{num(x.intensity, 3)}</td>
                  <td className="r">{num(x.plant.target, 3)}</td>
                  <td className={'r ' + (x.credits < 0 ? 'neg' : 'pos')}>{(x.credits >= 0 ? '+' : '') + num(x.credits)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Where {s.plant.name}'s emissions come from</h3>
          <div className="bars">
            {parts.map(([k, v]) => (
              <div className="bar" key={k}>
                <span>{SOURCE_LABELS[k]}</span>
                <div className="track">
                  <i style={{ width: `${(v / maxPart) * 100}%` }} />
                </div>
                <b>{num((v / s.total) * 100, 0)}%</b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="note">
        Credit value assumes ${num(state.priceUSD, 1)} per tonne and ₹{num(state.inrPerUSD)} per US$. Early Indian carbon credits are
        expected to trade at around $5–10 per tonne.{' '}
        {can(user, 'admin') && <Link to="/app/settings">Change assumptions</Link>}
      </p>
    </section>
  )
}

function EmptyState({ user, hasPlants }) {
  const admin = can(user, 'admin')
  return (
    <section className="empty">
      <h1>{hasPlants ? 'Add your first month of plant data' : 'Set up your first plant'}</h1>
      <p className="lede">
        {hasPlants
          ? 'Once a plant has monthly figures, this page shows its emissions intensity against target and the credits you are on course to earn or owe.'
          : admin
            ? 'Add each plant with its emissions-intensity target, then enter monthly production, fuel and electricity figures.'
            : 'An admin in your organization needs to add plants before data can be entered.'}
      </p>
      {hasPlants && can(user, 'edit') && (
        <Link className="btn primary big" to="/app/data">
          Enter plant data
        </Link>
      )}
      {!hasPlants && admin && (
        <Link className="btn primary big" to="/app/settings">
          Add a plant
        </Link>
      )}
    </section>
  )
}
