import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { loadEnv, required } from './env.ts'

const root = fileURLToPath(new URL('..', import.meta.url))

const files = () => [
  join(root, 'server/db/0000_compat.sql'),
  ...readdirSync(join(root, 'supabase/migrations'))
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => join(root, 'supabase/migrations', name)),
]

/**
 * Applies the files that are not recorded yet, then prepares the login role named
 * in `appUrl`. Runs as the database owner (`adminUrl`), never from the app.
 */
export async function migrate(adminUrl: string, appUrl: string): Promise<string[]> {
  const client = new pg.Client({ connectionString: adminUrl })
  await client.connect()
  try {
    // Two runners at once (two deploys) would apply the same file twice.
    await client.query('select pg_advisory_lock(727274)')
    await client.query('create schema if not exists app')
    await client.query('create table if not exists app.migrations (name text primary key, applied_at timestamptz not null default now())')
    const done = new Set((await client.query('select name from app.migrations')).rows.map((row) => row.name))

    const applied: string[] = []
    for (const path of files()) {
      const name = basename(path)
      if (done.has(name)) continue
      try {
        await client.query('begin')
        await client.query(readFileSync(path, 'utf8'))
        await client.query('insert into app.migrations (name) values ($1)', [name])
        await client.query('commit')
      } catch (error) {
        await client.query('rollback')
        throw new Error(`Migration ${name} failed: ${(error as Error).message}`, { cause: error })
      }
      applied.push(name)
    }

    await setUpAppRole(client, new URL(appUrl))
    return applied
  } finally {
    await client.end()
  }
}

/**
 * NOINHERIT: on its own the login can only touch the auth tables. It reaches app
 * data only after `set role authenticated`, where row level security applies.
 */
async function setUpAppRole(client: pg.Client, url: URL) {
  const name = decodeURIComponent(url.username)
  const role = client.escapeIdentifier(name)
  const password = client.escapeLiteral(decodeURIComponent(url.password))
  const found = await client.query('select 1 from pg_roles where rolname = $1', [name])
  if (!found.rowCount) await client.query(`create role ${role} login noinherit password ${password}`)
  await client.query(`
    grant authenticated to ${role};
    grant usage on schema auth to ${role};
    grant select, insert, update on auth.users to ${role};
    grant select, insert, delete on auth.sessions, auth.tokens to ${role};
  `)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  loadEnv()
  const applied = await migrate(required('DATABASE_ADMIN_URL'), required('DATABASE_URL'))
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.')
}
