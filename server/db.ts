import pg from 'pg'

// A `date` column has no time zone; the default parser would shift it by a day.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value)

export type Db = pg.Pool

export function createPool(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString })
  // An idle connection dropped by the database must not crash the server.
  pool.on('error', (error) => console.error('Database connection error:', error.message))
  return pool
}

export async function transaction<T>(pool: Db, run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const result = await run(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

/** Every query on app data goes through here, so row level security decides what the user may do. */
export function asUser<T>(pool: Db, userId: string, run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  return transaction(pool, async (client) => {
    await client.query('set local role authenticated')
    await client.query("select set_config('app.user_id', $1, true)", [userId])
    return run(client)
  })
}

/** Refuses to serve with a login that would skip row level security. */
export async function assertSafeRole(pool: Db) {
  const { rows } = await pool.query(
    `select rolsuper or rolbypassrls or rolinherit
       or pg_has_role(current_user, (select datdba from pg_database where datname = current_database()), 'member') as unsafe
     from pg_roles where rolname = current_user`,
  )
  if (rows[0].unsafe) {
    throw new Error('DATABASE_URL must use the restricted app login created by `npm run db:migrate`, not an owner or superuser.')
  }
}
