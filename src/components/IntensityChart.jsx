import { useEffect, useRef, useState } from 'react'
import { num, shortMonth } from '../lib/format.js'

// Monthly emissions intensity for one plant against its target.
export default function IntensityChart({ monthly, target }) {
  const box = useRef(null)
  const [w, setW] = useState(640)

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])

  const h = 280
  const pad = { l: 52, r: 92, t: 20, b: 34 }
  const vals = [...monthly.map((m) => m.intensity), target]
  const lo = Math.min(...vals) - 0.015
  const hi = Math.max(...vals) + 0.015
  const x = (i) => pad.l + (monthly.length < 2 ? 0 : (i * (w - pad.l - pad.r)) / (monthly.length - 1))
  const y = (v) => pad.t + ((hi - v) * (h - pad.t - pad.b)) / (hi - lo)
  const ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3)
  const path = monthly.map((m, i) => `${i ? 'L' : 'M'}${x(i)},${y(m.intensity)}`).join('')
  const area = monthly.length ? `${path}L${x(monthly.length - 1)},${y(target)}L${x(0)},${y(target)}Z` : ''
  const last = monthly[monthly.length - 1]

  return (
    <div ref={box} className="chart">
      <svg width={w} height={h} role="img" aria-label="Monthly emissions intensity against target">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="ax">
              {num(t, 3)}
            </text>
          </g>
        ))}
        <path d={area} className="gap" />
        <line x1={pad.l} x2={w - pad.r} y1={y(target)} y2={y(target)} className="target" />
        <text x={w - pad.r + 8} y={y(target) + 4} className="tlabel">
          Target {num(target, 3)}
        </text>
        <path d={path} className="line" />
        {monthly.map((m, i) => (
          <g key={m.month}>
            <circle cx={x(i)} cy={y(m.intensity)} r="5" className={m.intensity > target ? 'pt over' : 'pt'}>
              <title>{`${shortMonth(m.month)}: ${num(m.intensity, 3)} tCO₂e per t`}</title>
            </circle>
            <text x={x(i)} y={h - 10} textAnchor="middle" className="ax">
              {shortMonth(m.month)}
            </text>
          </g>
        ))}
        {last && (
          <text x={w - pad.r + 8} y={y(last.intensity) + (Math.abs(y(last.intensity) - y(target)) < 16 ? 18 : 4)} className="vlabel">
            {num(last.intensity, 3)}
          </text>
        )}
      </svg>
    </div>
  )
}
