// Sample data for the demo. Replace with real plant data from the API.

export const COMPANY = 'Example Cement Co.'
export const FY_LABEL = 'FY 2026–27'

// Months of the financial year with data so far (April–November 2026).
export const MONTHS = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']

// target = government emissions-intensity target, in tCO2e per tonne of cement.
export const PLANTS = [
  { id: 'A', name: 'Plant A', state: 'Andhra Pradesh', target: 0.63 },
  { id: 'B', name: 'Plant B', state: 'Madhya Pradesh', target: 0.655 },
  { id: 'C', name: 'Plant C', state: 'Tamil Nadu', target: 0.61 },
]

// Illustrative emission factors (tCO2 per unit). Replace with the values in BEE's procedures.
export const DEFAULT_FACTORS = {
  coal: 1.85, // per tonne of coal
  petcoke: 3.2, // per tonne of petcoke
  diesel: 2.68, // per kL of diesel
  grid: 0.716, // per MWh of grid electricity
  process: 0.525, // per tonne of clinker (calcination)
}

export const FACTOR_LABELS = {
  coal: 'Coal (per t)',
  petcoke: 'Petcoke (per t)',
  diesel: 'Diesel (per kL)',
  grid: 'Grid electricity (per MWh)',
  process: 'Clinker process (per t)',
}

// Monthly input fields: [key, label, unit]
export const FIELDS = [
  ['cement', 'Cement produced', 't'],
  ['clinker', 'Clinker produced', 't'],
  ['coal', 'Coal burned', 't'],
  ['petcoke', 'Petcoke burned', 't'],
  ['diesel', 'Diesel used', 'kL'],
  ['grid', 'Grid electricity', 'MWh'],
]

// Operating profile used to generate believable sample months.
const PROFILE = {
  A: { base: 160000, clinkerRatio: 0.68, coal: 0.115, petcoke: 0.028, kwh: 72 },
  B: { base: 120000, clinkerRatio: 0.72, coal: 0.12, petcoke: 0.03, kwh: 80 },
  C: { base: 140000, clinkerRatio: 0.66, coal: 0.11, petcoke: 0.025, kwh: 70 },
}

export function sampleEntry(plantId, monthIndex) {
  const p = PROFILE[plantId]
  const wobble = 1 + 0.05 * Math.sin(monthIndex * 1.3 + plantId.charCodeAt(0))
  const improve = 1 - 0.006 * monthIndex
  const cement = Math.round(p.base * wobble)
  const clinker = Math.round(cement * p.clinkerRatio)
  return {
    cement,
    clinker,
    coal: Math.round(clinker * p.coal * improve),
    petcoke: Math.round(clinker * p.petcoke),
    diesel: Math.round(cement * 0.0004),
    grid: Math.round((cement * p.kwh) / 1000),
  }
}
