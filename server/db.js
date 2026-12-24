import pg from 'pg'

let pool

function sslFor(url) {
  if (process.env.PGSSL === 'disable') return false
  if (/localhost|127\.0\.0\.1/.test(url)) return false
  return { rejectUnauthorized: false }
}

export function getPool() {
  if (!pool) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.')
    // Keep the pool small: on Vercel every function instance opens its own.
    pool = new pg.Pool({ connectionString: url, max: Number(process.env.PG_POOL_MAX || 5), ssl: sslFor(url) })
  }
  return pool
}

export const query = (text, params) => getPool().query(text, params)

// Run fn inside a transaction on one connection.
export async function tx(fn) {
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

export async function closePool() {
  if (pool) await pool.end()
  pool = undefined
}
