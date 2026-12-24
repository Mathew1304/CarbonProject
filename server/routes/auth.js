import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { query, tx } from '../db.js'
import { checkPassword, clearSession, hashPassword, publicUser, requireAuth, setSession, verifyGoogleCredential } from '../auth.js'
import { createOrgWithAdmin, publicOrg } from '../orgs.js'
import { body } from '../validate.js'

const r = Router()

// Slow down password guessing.
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false })

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(200)
const password = z.string().min(10, 'Use at least 10 characters for the password.').max(200)

async function orgFor(user) {
  const { rows } = await query('SELECT * FROM organizations WHERE id = $1', [user.org_id])
  return publicOrg(rows[0])
}

// Returns { user: null } when signed out, so the app can check quietly on load.
r.get('/me', async (req, res) => {
  if (!req.user) return res.json({ user: null, org: null })
  res.json({ user: publicUser(req.user), org: await orgFor(req.user) })
})

r.post(
  '/register',
  limiter,
  body(z.object({ orgName: z.string().trim().min(2).max(120), name: z.string().trim().min(1).max(120), email, password, sample: z.boolean().optional() })),
  async (req, res) => {
    const { orgName, name, email: mail, password: pw, sample } = req.body
    const { rows } = await query('SELECT 1 FROM users WHERE email = $1', [mail])
    if (rows[0]) return res.status(409).json({ error: 'An account with this email already exists. Sign in instead.' })
    const passwordHash = await hashPassword(pw)
    const { user } = await tx((c) => createOrgWithAdmin(c, { orgName, name, email: mail, passwordHash, sample: !!sample }))
    setSession(res, user)
    res.status(201).json({ user: publicUser(user), org: await orgFor(user) })
  },
)

r.post('/login', limiter, body(z.object({ email, password: z.string().min(1).max(200) })), async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [req.body.email])
  const user = rows[0]
  if (!user || !(await checkPassword(req.body.password, user.password_hash)))
    return res.status(401).json({ error: user && !user.password_hash ? 'This account uses Google sign-in.' : 'Email or password is incorrect.' })
  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])
  setSession(res, user)
  res.json({ user: publicUser(user), org: await orgFor(user) })
})

// Google: sign in an existing user, link an invited user, or (with orgName) create a new organization.
r.post(
  '/google',
  limiter,
  body(z.object({ credential: z.string().min(10), orgName: z.string().trim().min(2).max(120).optional(), sample: z.boolean().optional() })),
  async (req, res) => {
    const g = await verifyGoogleCredential(req.body.credential)
    let { rows } = await query('SELECT * FROM users WHERE google_sub = $1 OR email = $2 ORDER BY (google_sub = $1) DESC NULLS LAST LIMIT 1', [g.sub, g.email])
    let user = rows[0]
    if (user) {
      ;({ rows } = await query('UPDATE users SET google_sub = $1, last_login_at = now() WHERE id = $2 RETURNING *', [g.sub, user.id]))
      user = rows[0]
    } else if (req.body.orgName) {
      ;({ user } = await tx((c) => createOrgWithAdmin(c, { orgName: req.body.orgName, name: g.name, email: g.email, googleSub: g.sub, sample: !!req.body.sample })))
    } else {
      return res.status(404).json({ error: 'No account uses this Google email. Create an organization first, or ask your admin to invite you.', code: 'no_account' })
    }
    setSession(res, user)
    res.json({ user: publicUser(user), org: await orgFor(user) })
  },
)

r.post('/logout', (req, res) => {
  clearSession(res)
  res.json({ ok: true })
})

r.post(
  '/password',
  requireAuth,
  body(z.object({ current: z.string().max(200).optional(), next: password })),
  async (req, res) => {
    if (req.user.password_hash && !(await checkPassword(req.body.current || '', req.user.password_hash)))
      return res.status(400).json({ error: 'Your current password is incorrect.' })
    await query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(req.body.next), req.user.id])
    res.json({ ok: true })
  },
)

export default r
