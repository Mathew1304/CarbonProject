// Emissions calculation engine.

export function emissions(entry, f) {
  const parts = {
    process: entry.clinker * f.process,
    coal: entry.coal * f.coal,
    petcoke: entry.petcoke * f.petcoke,
    diesel: entry.diesel * f.diesel,
    grid: entry.grid * f.grid,
  }
  const total = Object.values(parts).reduce((a, b) => a + b, 0)
  return { parts, total, intensity: entry.cement ? total / entry.cement : 0 }
}

export const key = (plantId, month) => `${plantId}|${month}`

// Year-to-date figures and full-year projection for one plant.
export function plantStats(plant, entries, factors) {
  const months = Object.keys(entries)
    .filter((k) => k.startsWith(plant.id + '|'))
    .map((k) => k.split('|')[1])
    .sort()
  const monthly = months.map((m) => {
    const e = entries[key(plant.id, m)]
    return { month: m, ...emissions(e, factors), cement: e.cement }
  })
  const cement = monthly.reduce((a, r) => a + r.cement, 0)
  const total = monthly.reduce((a, r) => a + r.total, 0)
  const parts = {}
  for (const r of monthly) for (const [k, v] of Object.entries(r.parts)) parts[k] = (parts[k] || 0) + v
  const intensity = cement ? total / cement : 0
  const projectedCement = months.length ? (cement / months.length) * 12 : 0
  // Positive = surplus credits earned; negative = credits the plant must buy.
  const credits = (plant.target - intensity) * projectedCement
  return { plant, months, monthly, cement, total, parts, intensity, projectedCement, credits }
}

export function creditValueINR(credits, priceUSD, inrPerUSD) {
  return credits * priceUSD * inrPerUSD
}
