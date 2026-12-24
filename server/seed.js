// Creates a demo organization with sample data: npm run db:seed
// Sign in with the email and password printed below.
import './env.js'
import { closePool, query, tx } from './db.js'
import { hashPassword } from './auth.js'
import { createOrgWithAdmin } from './orgs.js'

const email = process.env.SEED_EMAIL || 'admin@example.com'
const password = process.env.SEED_PASSWORD || 'change-me-please'

const { rows } = await query('SELECT 1 FROM users WHERE email = $1', [email])
if (rows[0]) {
  console.log(`${email} already exists; nothing to do.`)
} else {
  await tx(async (c) => {
    const { org } = await createOrgWithAdmin(c, {
      orgName: 'Example Cement Co.',
      name: 'Demo Admin',
      email,
      passwordHash: await hashPassword(password),
      sample: true,
    })
    const extra = [
      ['editor@example.com', 'Plant Editor', 'editor'],
      ['verifier@example.com', 'External Verifier', 'verifier'],
    ]
    for (const [e, n, r] of extra)
      await c.query('INSERT INTO users (org_id, email, name, role, password_hash) VALUES ($1,$2,$3,$4,$5)', [org.id, e, n, r, await hashPassword(password)])
  })
  console.log(`Seeded. Sign in as ${email}, editor@example.com or verifier@example.com with password: ${password}`)
}
await closePool()
