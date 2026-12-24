import { Router } from 'express'
import { z } from 'zod'
import { query } from '../db.js'
import { hashPassword, requireRole } from '../auth.js'
import { body } from '../validate.js'

const r = Router()
r.use(requireRole('admin'))

const role = z.enum(['admin', 'editor', 'verifier'])

r.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT id, email, name, role, created_at, last_login_at, password_hash IS NOT NULL AS has_password, google_sub IS NOT NULL AS google
     FROM users WHERE org_id = $1 ORDER BY created_at`,
    [req.user.org_id],
  )
  res.json({ users: rows })
})

// Invite a colleague. With a temporary password they can sign in at once; without one,
// they sign in with Google using this email address.
r.post(
  '/',
  body(
    z.object({
      email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
      name: z.string().trim().min(1).max(120),
      role,
      password: z.union([z.literal(''), z.string().min(10, 'Temporary passwords need at least 10 characters.').max(200)]).optional(),
    }),
  ),
  async (req, res) => {
    const { email, name, role: rl, password } = req.body
    try {
      await query('INSERT INTO users (org_id, email, name, role, password_hash) VALUES ($1,$2,$3,$4,$5)', [
        req.user.org_id,
        email,
        name,
        rl,
        password ? await hashPassword(password) : null,
      ])
    } catch (e) {
      if (e.code === '23505') return res.status(409).json({ error: 'That email already has an account.' })
      throw e
    }
    res.status(201).json({ ok: true })
  },
)

async function adminCount(orgId) {
  const { rows } = await query("SELECT count(*)::int AS n FROM users WHERE org_id = $1 AND role = 'admin'", [orgId])
  return rows[0].n
}

r.patch('/:id', body(z.object({ role })), async (req, res) => {
  const { rows } = await query('SELECT role FROM users WHERE id = $1 AND org_id = $2', [req.params.id, req.user.org_id])
  if (!rows[0]) return res.status(404).json({ error: 'User not found.' })
  if (rows[0].role === 'admin' && req.body.role !== 'admin' && (await adminCount(req.user.org_id)) < 2)
    return res.status(400).json({ error: 'Keep at least one admin in the organization.' })
  await query('UPDATE users SET role = $1 WHERE id = $2', [req.body.role, req.params.id])
  res.json({ ok: true })
})

r.delete('/:id', async (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'You cannot remove your own account.' })
  const { rowCount } = await query('DELETE FROM users WHERE id = $1 AND org_id = $2', [req.params.id, req.user.org_id])
  if (!rowCount) return res.status(404).json({ error: 'User not found.' })
  res.json({ ok: true })
})

export default r
