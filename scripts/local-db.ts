// A PostgreSQL server for development, nothing to install: `npm run db:local`.
// Data stays in .pgdata/. Stop it with Ctrl+C.
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import EmbeddedPostgres from 'embedded-postgres'

const databaseDir = fileURLToPath(new URL('../.pgdata', import.meta.url))
const fresh = !existsSync(`${databaseDir}/PG_VERSION`)
const postgres = new EmbeddedPostgres({
  databaseDir,
  port: 54329,
  // Local development only; the database listens on this machine alone.
  user: 'postgres',
  password: 'postgres',
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => {},
})

if (fresh) await postgres.initialise()
await postgres.start()
if (fresh) await postgres.createDatabase('campus_lost_found')
console.log('PostgreSQL is running on 127.0.0.1:54329. Keep this window open.')

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void postgres.stop().then(() => process.exit(0)))
}
