// Starts a throwaway local PostgreSQL for development, without Docker: npm run db:local
// Data is kept in .pgdata/ between runs. Stop it with Ctrl+C.
import fs from 'node:fs'
import EmbeddedPostgres from 'embedded-postgres'

const port = Number(process.env.LOCAL_PG_PORT || 5433)
const dir = process.env.LOCAL_PG_DIR || './.pgdata'
const fresh = !fs.existsSync(dir)
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'postgres', password: 'postgres', port, persistent: true })

if (fresh) await pg.initialise()
await pg.start()
try {
  await pg.createDatabase('emitrace')
} catch {
  /* already exists */
}
console.log(`Local PostgreSQL running. DATABASE_URL=postgres://postgres:postgres@localhost:${port}/emitrace`)

const stop = async () => {
  await pg.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
