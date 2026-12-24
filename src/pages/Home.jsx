import { Link } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import Logo from '../components/Logo.jsx'

const STEPS = [
  ['Collect', 'Monthly production, fuel and electricity figures from each plant, typed in or imported from your ERP as CSV.'],
  ['Calculate', 'Emissions and emissions intensity per tonne of cement, using the factors your organization sets.'],
  ['Secure', 'Every save is fingerprinted and linked to the one before it, so a changed number cannot hide.'],
  ['Report', 'A compliance summary with the evidence a verifier needs, ready to copy into your filing.'],
]

const ROLES = [
  ['Admins', 'Set targets, emission factors and credit prices, add plants and invite the team.'],
  ['Editors', 'Enter and correct plant data. Every change is recorded with their name.'],
  ['Verifiers', 'Read everything, check the audit chain and record a signed-off verification.'],
]

// Illustrative chart for the hero: intensity falling toward a target line.
function HeroChart() {
  const pts = [0.672, 0.668, 0.661, 0.655, 0.646, 0.64, 0.633, 0.626]
  const x = (i) => 30 + i * 52
  const y = (v) => 30 + (0.68 - v) * 3200
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')
  return (
    <svg viewBox="0 0 440 250" className="hero-chart" role="img" aria-label="Example: emissions intensity falling below the target line over eight months">
      <rect x="0" y="0" width="440" height="250" rx="14" className="hc-bg" />
      <text x="24" y="26" className="hc-t">
        Plant intensity, tCO₂e per tonne
      </text>
      <line x1="30" x2="400" y1={y(0.65)} y2={y(0.65)} className="hc-target" />
      <text x="404" y={y(0.65) + 4} className="hc-tl">
        target
      </text>
      <path d={`${d}L${x(7)},${y(0.65)}L${x(0)},${y(0.65)}Z`} className="hc-gap" />
      <path d={d} className="hc-line" />
      {pts.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="6" className={v > 0.65 ? 'hc-pt over' : 'hc-pt'} />
      ))}
      <g className="hc-badge" transform="translate(34 182)">
        <rect width="166" height="52" rx="10" />
        <text x="14" y="22">
          Audit trail
        </text>
        <text x="14" y="42" className="b">
          Chain verified
        </text>
      </g>
    </svg>
  )
}

export default function Home() {
  const { user } = useAuth()
  return (
    <div className="home">
      <header className="home-top">
        <div className="wrap topbar">
          <Logo />
          <nav className="row-tight">
            {user ? (
              <Link className="btn primary" to="/app">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link className="btn ghost" to="/login">
                  Sign in
                </Link>
                <Link className="btn primary" to="/register">
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
        <section className="wrap hero">
          <div>
            <h1>Carbon compliance your verifier can trust</h1>
            <p className="hero-sub">
              Emitrace tracks each plant's emissions intensity against its Carbon Credit Trading Scheme target, shows the
              credits you are on course to earn or owe, and keeps a tamper-evident record of every number.
            </p>
            <div className="row">
              <Link className="btn primary big" to={user ? '/app' : '/register'}>
                {user ? 'Open dashboard' : 'Create your organization'}
              </Link>
              {!user && (
                <Link className="btn big" to="/login">
                  Sign in
                </Link>
              )}
            </div>
            <p className="note">New organizations can start with sample plants to explore.</p>
          </div>
          <HeroChart />
        </section>
      </header>

      <section className="band">
        <div className="wrap">
          <h2 className="section-title">From plant data to a verified report</h2>
          <ol className="steps">
            {STEPS.map(([t, d]) => (
              <li key={t}>
                <b>{t}</b>
                <span>{d}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="band alt">
        <div className="wrap split even">
          <div>
            <h2 className="section-title">Why a tamper-evident trail matters</h2>
            <p>
              Spreadsheets can be edited by anyone, and nothing shows that a figure changed after it was reported. Emitrace
              stores a SHA-256 fingerprint of every entry in a hash-linked chain. If a stored value no longer matches its
              recorded fingerprint, the audit screen names the plant and month at once.
            </p>
            <p>Each month's fingerprints combine into one Merkle root, ready to anchor on a permissioned blockchain.</p>
          </div>
          <div>
            <h2 className="section-title">Built for the whole team</h2>
            <ul className="roles">
              {ROLES.map(([t, d]) => (
                <li key={t}>
                  <b>{t}</b>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <footer className="wrap foot">
        <Logo small />
        <span>Emission factors and credit prices in sample data are illustrative.</span>
      </footer>
    </div>
  )
}
