// Tamper-evident audit ledger.
//
// Every change to a plant's monthly data appends a record holding:
//   dataHash  = SHA-256 of the entry's values
//   prevHash  = hash of the previous record
//   hash      = SHA-256 of this record (including prevHash)
// Changing any stored value, or any past record, breaks the match and is detected.
//
// In this demo the ledger lives in the browser. In production, each month's
// Merkle root would be anchored on a permissioned blockchain (e.g. Hyperledger Besu).

import { sha256 } from './sha256.js'
import { FIELDS } from '../data/sample.js'

export const ZERO = '0'.repeat(64)

export function entryHash(plantId, month, entry) {
  const values = entry ? FIELDS.map(([k]) => Number(entry[k])) : 'deleted'
  return sha256(JSON.stringify([plantId, month, values]))
}

export function recordHash(r) {
  return sha256([r.index, r.time, r.plantId, r.month, r.action, r.dataHash, r.prevHash].join('|'))
}

export function appendRecord(ledger, { plantId, month, action, entry, time }) {
  const prevHash = ledger.length ? ledger[ledger.length - 1].hash : ZERO
  const rec = {
    index: ledger.length + 1,
    time,
    plantId,
    month,
    action,
    dataHash: entryHash(plantId, month, entry),
    prevHash,
    snapshot: entry ? { ...entry } : null,
  }
  rec.hash = recordHash(rec)
  return [...ledger, rec]
}

// Check the chain itself, then check today's stored data against the latest record for each entry.
export function verify(ledger, entries) {
  const issues = []
  let prev = ZERO
  for (const r of ledger) {
    if (r.prevHash !== prev) issues.push({ type: 'chain', index: r.index, text: `Record ${r.index} does not link to the record before it.` })
    if (recordHash(r) !== r.hash) issues.push({ type: 'chain', index: r.index, text: `Record ${r.index} was altered after it was written.` })
    prev = r.hash
  }
  const latest = latestByEntry(ledger)
  for (const [k, r] of Object.entries(latest)) {
    const [plantId, month] = k.split('|')
    if (entryHash(plantId, month, entries[k]) !== r.dataHash)
      issues.push({ type: 'data', key: k, plantId, month, text: 'Stored values differ from the last recorded version.' })
  }
  for (const k of Object.keys(entries))
    if (!latest[k]) issues.push({ type: 'data', key: k, text: 'Entry exists with no ledger record.' })
  return { ok: issues.length === 0, issues, head: prev, checkedAt: new Date().toLocaleString('en-IN') }
}

export function latestByEntry(ledger) {
  const out = {}
  for (const r of ledger) out[`${r.plantId}|${r.month}`] = r
  return out
}

// Merkle root of each month's latest entry hashes: the value that would be anchored on-chain.
export function monthlyRoots(ledger) {
  const latest = latestByEntry(ledger)
  const byMonth = {}
  for (const [k, r] of Object.entries(latest)) (byMonth[k.split('|')[1]] ||= []).push(r.dataHash)
  return Object.keys(byMonth)
    .sort()
    .map((month) => ({ month, leaves: byMonth[month].length, root: merkle(byMonth[month].sort()) }))
}

function merkle(leaves) {
  let level = leaves
  while (level.length > 1) {
    const next = []
    for (let i = 0; i < level.length; i += 2) next.push(sha256(level[i] + (level[i + 1] ?? level[i])))
    level = next
  }
  return level[0]
}
