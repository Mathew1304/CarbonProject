export const num = (n, d = 0) =>
  Number(n).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })

export function inr(n) {
  const a = Math.abs(n)
  if (a >= 1e7) return `₹${num(n / 1e7, 2)} crore`
  if (a >= 1e5) return `₹${num(n / 1e5, 1)} lakh`
  return `₹${num(n)}`
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const monthLabel = (m) => `${MON[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
export const shortMonth = (m) => MON[Number(m.slice(5, 7)) - 1]
export const short = (h) => (h ? `${h.slice(0, 8)}…${h.slice(-6)}` : '')

export function nowStamp() {
  const d = new Date()
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

// Indian financial year (April to March) for a date, e.g. "FY 2026–27".
export function fyLabel(d = new Date()) {
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1
  return `FY ${y}–${String((y + 1) % 100).padStart(2, '0')}`
}
