import { DEFAULT_FACTORS, MONTHS, PLANTS, sampleEntry } from '../src/data/sample.js'
import { appendLedger } from './ledger.js'

// Create an organization with its first admin. Runs inside a transaction.
export async function createOrgWithAdmin(client, { orgName, name, email, passwordHash = null, googleSub = null, sample = false }) {
  const { rows: orgRows } = await client.query(
    'INSERT INTO organizations (name, factors) VALUES ($1, $2) RETURNING *',
    [orgName, JSON.stringify(DEFAULT_FACTORS)],
  )
  const org = orgRows[0]
  const { rows: userRows } = await client.query(
    `INSERT INTO users (org_id, email, name, password_hash, google_sub, role, last_login_at)
     VALUES ($1, $2, $3, $4, $5, 'admin', now()) RETURNING *`,
    [org.id, email, name, passwordHash, googleSub],
  )
  const user = userRows[0]
  if (sample) await loadSampleData(client, org.id, user.id)
  return { org, user }
}

// Three sample cement plants with eight months of data, each recorded in the ledger.
export async function loadSampleData(client, orgId, userId) {
  const ids = {}
  for (const p of PLANTS) {
    const { rows } = await client.query(
      'INSERT INTO plants (org_id, code, name, state, target) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [orgId, p.id, p.name, p.state, p.target],
    )
    ids[p.id] = rows[0].id
  }
  for (const [i, month] of MONTHS.entries()) {
    for (const p of PLANTS) {
      const e = sampleEntry(p.id, i)
      await client.query(
        `INSERT INTO entries (plant_id, month, cement, clinker, coal, petcoke, diesel, grid, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [ids[p.id], month, e.cement, e.clinker, e.coal, e.petcoke, e.diesel, e.grid, userId],
      )
      await appendLedger(client, orgId, { plantCode: p.id, month, action: 'Created (sample)', entry: e, userId })
    }
  }
}

export const publicOrg = (o) => ({
  id: o.id,
  name: o.name,
  priceUSD: o.price_usd,
  inrPerUSD: o.inr_per_usd,
  factors: o.factors,
})
