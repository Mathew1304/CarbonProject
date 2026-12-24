import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { OAuth2Client } from 'google-auth-library'
import { query } from './db.js'
import { isProd } from './env.js'

const COOKIE = 'emitrace_session'
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

let devSecret
function secret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET
  if (isProd) throw new Error('JWT_SECRET must be set in production.')
  devSecret ||= crypto.randomBytes(32).toString('hex')
  return devSecret
}

export const hashPassword = (pw) => bcrypt.hash(pw, 12)
export const checkPassword = (pw, hash) => (hash ? bcrypt.compare(pw, hash) : Promise.resolve(false))

export function setSession(res, user) {
  const token = jwt.sign({ uid: user.id }, secret(), { expiresIn: Math.floor(MAX_AGE_MS / 1000) })
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: MAX_AGE_MS, path: '/' })
}

export function clearSession(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: isProd, path: '/' })
}

export const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, hasPassword: !!u.password_hash, google: !!u.google_sub })

// Loads the signed-in user (fresh from the database, so role changes apply at once).
export async function authenticate(req, _res, next) {
  const token = req.cookies?.[COOKIE]
  if (!token) return next()
  try {
    const { uid } = jwt.verify(token, secret())
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [uid])
    if (rows[0]) req.user = rows[0]
  } catch {
    /* invalid or expired token: treat as signed out */
  }
  next()
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in.' })
  next()
}

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Please sign in.' })
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Your role does not allow this action.' })
    next()
  }

let googleClient
export async function verifyGoogleCredential(credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) throw Object.assign(new Error('Google sign-in is not configured.'), { status: 400 })
  googleClient ||= new OAuth2Client(clientId)
  const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId })
  const p = ticket.getPayload()
  if (!p?.email || !p.email_verified) throw Object.assign(new Error('Your Google email is not verified.'), { status: 400 })
  return { sub: p.sub, email: p.email.toLowerCase(), name: p.name || p.email.split('@')[0] }
}
