// Creates or updates the database tables: npm run db:migrate
import './env.js'
import fs from 'node:fs'
import { closePool, query } from './db.js'

const sql = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
await query(sql)
console.log('Database schema is up to date.')
await closePool()
