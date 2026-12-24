import './env.js'
import path from 'node:path'
import fs from 'node:fs'
import express from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { authenticate } from './auth.js'
import authRoutes from './routes/auth.js'
import dataRoutes from './routes/data.js'
import userRoutes from './routes/users.js'

const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com/gsi/style'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        frameSrc: ['https://accounts.google.com/gsi/'],
        connectSrc: ["'self'", 'https://accounts.google.com/gsi/'],
        imgSrc: ["'self'", 'data:', 'https://*.googleusercontent.com'],
      },
    },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  }),
)
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())

// Reject state-changing requests from other sites (defence in depth beside SameSite cookies).
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  const origin = req.get('origin')
  const allowed = process.env.APP_URL
  if (origin && allowed && origin !== allowed) return res.status(403).json({ error: 'Request from an unexpected origin.' })
  next()
})

app.use('/api', authenticate)
app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.get('/api/config', (_req, res) =>
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null, demoMode: process.env.DEMO_MODE === 'true' }),
)
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api', dataRoutes)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }))

// Optional: serve the built frontend from the same server (Docker or a single VM). Vercel serves it itself.
const dist = path.resolve(process.cwd(), 'dist')
if (process.env.SERVE_STATIC === 'true' && fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }))
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

// Errors: thrown errors with .status are safe to show; anything else is logged and hidden.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message })
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' })
})

export default app
