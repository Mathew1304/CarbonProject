import { Router } from 'express'
import { z } from 'zod'
import { query, tx } from '../db.js'
import { requireAuth, requireRole } from '../auth.js'
import { body } from '../validate.js'
import { publicOrg } from '../orgs.js'
import { appendLedger, loadEntries, loadLedger, pickValues, verifyOrg, VALUE_FIELDS } from '../ledger.js'

const r = Router()
r.use(requireAuth)

const editors = requireRole('admin', 'editor')
const admins = requireRole('admin')
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

const values = z.object(
  Object.fromEntries(VALUE_FIELDS.map((k) => [k, z.coerce.number().finite().min(0, `${k} must be zero or more.`)])),
).refine((v) => v.cement > 0, 'Cement produced must be more than zero.')

async function plantByCode(db, orgId, code) {
  const { rows } = await db.query('SELECT * FROM plants WHERE org_id = $1 AND code = $2', [orgId, code])
  return rows[0]
}

// Upsert one month and record it in the ledger, in one transaction.
async function saveEntry(c, user, plant, month, v, action) {
  const { rows } = await c.query('SELECT 1 FROM entries WHERE plant_id = $1 AND month = $2', [plant.id, month])
  await c.query(
    `INSERT INTO entries (plant_id, month, cement, clinker, coal, petcoke, diesel, grid, updated_by, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now())
     ON CONFLICT (plant_id, month) DO UPDATE SET cement=$3, clinker=$4, coal=$5, petcoke=$6, diesel=$7, grid=$8, updated_by=$9, updated_at=now()`,
    [plant.id, month, v.cement, v.clinker, v.coal, v.petcoke, v.diesel, v.grid, user.id],
  )
  await appendLedger(c, user.org_id, {
    plantCode: plant.code,
    month,
    action: (rows[0] ? 'Updated' : 'Created') + (action ? ` (${action})` : ''),
    entry: v,
    userId: user.id,
  })
}

// Everything the app needs in one call.
r.get('/workspace', async (req, res) => {
  const org = req.user.org_id
  const [{ rows: o }, { rows: plants }, entries, ledger, check, { rows: verifs }] = await Promise.all([
    query('SELECT * FROM organizations WHERE id = $1', [org]),
    query('SELECT id, code, name, state, target FROM plants WHERE org_id = $1 ORDER BY code', [org]),
    loadEntries({ query }, org),
    loadLedger({ query }, org),
    verifyOrg({ query }, org),
    query(
      `SELECT v.id, v.ok, v.head_hash, v.records, v.note, v.created_at, u.name AS user_name
       FROM verifications v LEFT JOIN users u ON u.id = v.user_id WHERE v.org_id = $1 ORDER BY v.created_at DESC LIMIT 20`,
      [org],
    ),
  ])
  res.json({
    org: publicOrg(o[0]),
    plants,
    entries: entries.map((e) => ({ plant: e.code, month: e.month, ...pickValues(e) })),
    ledger,
    check,
    verifications: verifs.map((v) => ({ id: v.id, ok: v.ok, head: v.head_hash, records: v.records, note: v.note, at: v.created_at, by: v.user_name })),
  })
})

r.put('/entries/:code/:month', editors, body(values), async (req, res) => {
  if (!MONTH.test(req.params.month)) return res.status(400).json({ error: 'Month must look like 2026-07.' })
  const plant = await plantByCode({ query }, req.user.org_id, req.params.code)
  if (!plant) return res.status(404).json({ error: 'Plant not found.' })
  await tx((c) => saveEntry(c, req.user, plant, req.params.month, req.body))
  res.json({ ok: true })
})

r.post(
  '/entries/import',
  editors,
  body(z.object({ rows: z.array(z.object({ plant: z.string().min(1).max(20), month: z.string().regex(MONTH), values })).min(1).max(1000) })),
  async (req, res) => {
    await tx(async (c) => {
      for (const row of req.body.rows) {
        const plant = await plantByCode(c, req.user.org_id, row.plant.toUpperCase())
        if (!plant) throw Object.assign(new Error(`Unknown plant code ${row.plant}.`), { status: 400 })
        await saveEntry(c, req.user, plant, row.month, row.values, 'import')
      }
    })
    res.json({ ok: true, imported: req.body.rows.length })
  },
)

// Undo: put back the version recorded before the latest one (or remove the month if there was none).
r.post('/entries/:code/:month/revert', editors, async (req, res) => {
  const plant = await plantByCode({ query }, req.user.org_id, req.params.code)
  if (!plant) return res.status(404).json({ error: 'Plant not found.' })
  await tx(async (c) => {
    const { rows } = await c.query(
      'SELECT snapshot FROM ledger_records WHERE org_id = $1 AND plant_code = $2 AND month = $3 ORDER BY idx DESC LIMIT 2',
      [req.user.org_id, plant.code, req.params.month],
    )
    if (!rows.length) throw Object.assign(new Error('Nothing to undo for this month.'), { status: 400 })
    const prev = rows[1]?.snapshot || null
    if (prev) {
      const v = pickValues(prev)
      await c.query(
        'UPDATE entries SET cement=$3, clinker=$4, coal=$5, petcoke=$6, diesel=$7, grid=$8, updated_by=$9, updated_at=now() WHERE plant_id=$1 AND month=$2',
        [plant.id, req.params.month, v.cement, v.clinker, v.coal, v.petcoke, v.diesel, v.grid, req.user.id],
      )
      await appendLedger(c, req.user.org_id, { plantCode: plant.code, month: req.params.month, action: 'Reverted', entry: v, userId: req.user.id })
    } else {
      await c.query('DELETE FROM entries WHERE plant_id = $1 AND month = $2', [plant.id, req.params.month])
      await appendLedger(c, req.user.org_id, { plantCode: plant.code, month: req.params.month, action: 'Deleted', entry: null, userId: req.user.id })
    }
  })
  res.json({ ok: true })
})

r.post('/verifications', requireRole('admin', 'verifier'), body(z.object({ note: z.string().trim().max(1000).default('') })), async (req, res) => {
  const check = await verifyOrg({ query }, req.user.org_id)
  await query('INSERT INTO verifications (org_id, user_id, ok, head_hash, records, note) VALUES ($1,$2,$3,$4,$5,$6)', [
    req.user.org_id,
    req.user.id,
    check.ok,
    check.head,
    check.records,
    req.body.note,
  ])
  res.status(201).json({ ok: true, check })
})

// Organization settings
r.put(
  '/org',
  admins,
  body(
    z.object({
      name: z.string().trim().min(2).max(120),
      priceUSD: z.coerce.number().finite().min(0).max(1000),
      inrPerUSD: z.coerce.number().finite().min(0).max(1000),
      factors: z.object({ coal: z.number(), petcoke: z.number(), diesel: z.number(), grid: z.number(), process: z.number() }).refine(
        (f) => Object.values(f).every((x) => Number.isFinite(x) && x >= 0),
        'Emission factors must be zero or more.',
      ),
    }),
  ),
  async (req, res) => {
    const { name, priceUSD, inrPerUSD, factors } = req.body
    await query('UPDATE organizations SET name=$1, price_usd=$2, inr_per_usd=$3, factors=$4 WHERE id=$5', [name, priceUSD, inrPerUSD, JSON.stringify(factors), req.user.org_id])
    res.json({ ok: true })
  },
)

const plantBody = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,12}$/, 'Plant code: letters, digits or dashes, up to 12.'),
  name: z.string().trim().min(1).max(120),
  state: z.string().trim().max(80).default(''),
  target: z.coerce.number().finite().positive('Target must be more than zero.').max(10),
})

r.post('/plants', admins, body(plantBody), async (req, res) => {
  const { code, name, state, target } = req.body
  try {
    await query('INSERT INTO plants (org_id, code, name, state, target) VALUES ($1,$2,$3,$4,$5)', [req.user.org_id, code, name, state, target])
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: `Plant code ${code} is already used.` })
    throw e
  }
  res.status(201).json({ ok: true })
})

// The code is fixed once data exists, because ledger records refer to it.
r.put('/plants/:id', admins, body(plantBody.omit({ code: true })), async (req, res) => {
  const { name, state, target } = req.body
  const { rowCount } = await query('UPDATE plants SET name=$1, state=$2, target=$3 WHERE id=$4 AND org_id=$5', [name, state, target, req.params.id, req.user.org_id])
  if (!rowCount) return res.status(404).json({ error: 'Plant not found.' })
  res.json({ ok: true })
})

// Demo helpers: change stored data without a ledger record, then put it back. Only when DEMO_MODE=true.
const demoOnly = (req, res, next) => (process.env.DEMO_MODE === 'true' ? next() : res.status(404).json({ error: 'Not found.' }))

r.post('/demo/tamper', demoOnly, admins, async (req, res) => {
  const { rowCount } = await query(
    `UPDATE entries SET coal = round(coal * 0.85) WHERE (plant_id, month) = (
       SELECT e.plant_id, e.month FROM entries e JOIN plants p ON p.id = e.plant_id WHERE p.org_id = $1 ORDER BY p.code DESC, e.month LIMIT 1 OFFSET 3)`,
    [req.user.org_id],
  )
  res.json({ ok: rowCount > 0 })
})

r.post('/demo/restore', demoOnly, admins, async (req, res) => {
  const ledger = await loadLedger({ query }, req.user.org_id)
  const latest = {}
  for (const rec of ledger) latest[`${rec.plantId}|${rec.month}`] = rec
  await tx(async (c) => {
    for (const rec of Object.values(latest)) {
      const plant = await plantByCode(c, req.user.org_id, rec.plantId)
      if (!plant) continue
      if (!rec.snapshot) {
        await c.query('DELETE FROM entries WHERE plant_id = $1 AND month = $2', [plant.id, rec.month])
        continue
      }
      const v = pickValues(rec.snapshot)
      await c.query(
        `INSERT INTO entries (plant_id, month, cement, clinker, coal, petcoke, diesel, grid) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (plant_id, month) DO UPDATE SET cement=$3, clinker=$4, coal=$5, petcoke=$6, diesel=$7, grid=$8`,
        [plant.id, rec.month, v.cement, v.clinker, v.coal, v.petcoke, v.diesel, v.grid],
      )
    }
  })
  res.json({ ok: true })
})

export default r
