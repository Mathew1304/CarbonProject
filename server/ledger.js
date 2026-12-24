// Server side of the audit ledger. Uses the same hashing as the frontend (src/lib/ledger.js).
import { entryHash, recordHash, verify, ZERO } from '../src/lib/ledger.js'
import { FIELDS } from '../src/data/sample.js'

export const VALUE_FIELDS = FIELDS.map(([k]) => k)

export function pickValues(row) {
  return Object.fromEntries(VALUE_FIELDS.map((k) => [k, Number(row[k])]))
}

// Append one record. Must run inside a transaction (client from tx()).
// Locking the organization row serializes writers so the chain never forks.
export async function appendLedger(client, orgId, { plantCode, month, action, entry, userId, time }) {
  await client.query('SELECT id FROM organizations WHERE id = $1 FOR UPDATE', [orgId])
  const { rows } = await client.query(
    'SELECT idx, hash FROM ledger_records WHERE org_id = $1 ORDER BY idx DESC LIMIT 1',
    [orgId],
  )
  const rec = {
    index: (rows[0]?.idx || 0) + 1,
    time: time || new Date().toISOString(),
    plantId: plantCode,
    month,
    action,
    dataHash: entryHash(plantCode, month, entry),
    prevHash: rows[0]?.hash || ZERO,
  }
  rec.hash = recordHash(rec)
  await client.query(
    `INSERT INTO ledger_records (org_id, idx, time, plant_code, month, action, data_hash, prev_hash, hash, snapshot, user_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [orgId, rec.index, rec.time, plantCode, month, action, rec.dataHash, rec.prevHash, rec.hash, entry ? JSON.stringify(entry) : null, userId || null],
  )
  return rec
}

export function toRecord(r) {
  return {
    index: r.idx,
    time: r.time,
    plantId: r.plant_code,
    month: r.month,
    action: r.action,
    dataHash: r.data_hash,
    prevHash: r.prev_hash,
    hash: r.hash,
    snapshot: r.snapshot,
    user: r.user_name || null,
  }
}

export async function loadLedger(db, orgId) {
  const { rows } = await db.query(
    `SELECT l.*, u.name AS user_name FROM ledger_records l LEFT JOIN users u ON u.id = l.user_id
     WHERE l.org_id = $1 ORDER BY l.idx`,
    [orgId],
  )
  return rows.map(toRecord)
}

export async function loadEntries(db, orgId) {
  const { rows } = await db.query(
    `SELECT p.code, e.* FROM entries e JOIN plants p ON p.id = e.plant_id WHERE p.org_id = $1 ORDER BY p.code, e.month`,
    [orgId],
  )
  return rows
}

export async function verifyOrg(db, orgId) {
  const ledger = await loadLedger(db, orgId)
  const rows = await loadEntries(db, orgId)
  const entries = Object.fromEntries(rows.map((r) => [`${r.code}|${r.month}`, pickValues(r)]))
  return { ...verify(ledger, entries), records: ledger.length }
}
