/**
 * The real server against a real PostgreSQL. With TEST_DATABASE_URL (a superuser
 * connection, as in CI) that server is used; otherwise a temporary embedded one
 * is started. Everything happens in a database created for the run.
 */
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../server/app.ts'
import type { Config } from '../../server/config.ts'
import { assertSafeRole, createPool } from '../../server/db.ts'
import { migrate } from '../../server/migrate.ts'

const ORIGIN = 'http://localhost:5173'
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const database = `clf_test_${Date.now()}`

const mails: { to: string; text: string }[] = []
let stopPostgres = async () => {}
let superuserUrl: string
let adminUrl: string
let appUrl: string
let uploadDir: string
let app: ReturnType<typeof createApp>
let base: string
let applied: string[]

const withDatabase = (url: string, name: string, user?: string, password?: string) => {
  const next = new URL(url)
  next.pathname = `/${name}`
  if (user) next.username = user
  if (password) next.password = password
  return next.toString()
}

async function sql(url: string, text: string, values?: unknown[]) {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    return await client.query(text, values)
  } finally {
    await client.end()
  }
}

beforeAll(async () => {
  if (process.env.TEST_DATABASE_URL) {
    superuserUrl = process.env.TEST_DATABASE_URL
  } else {
    const { default: EmbeddedPostgres } = await import('embedded-postgres')
    const dir = await mkdtemp(join(tmpdir(), 'clf-pg-'))
    const port = 55_000 + Math.floor(Math.random() * 1000)
    const postgres = new EmbeddedPostgres({
      databaseDir: join(dir, 'data'), port, user: 'postgres', password: 'postgres', persistent: false,
      initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {}, onError: () => {},
    })
    await postgres.initialise()
    await postgres.start()
    stopPostgres = async () => {
      await postgres.stop()
      await rm(dir, { recursive: true, force: true })
    }
    superuserUrl = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`
  }

  // Migrate as an ordinary database owner, the way DEPLOY.md sets up the server.
  await sql(superuserUrl, `do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'clf_test_owner') then
      create role clf_test_owner login createrole password 'owner';
    end if; end $$`)
  await sql(superuserUrl, `create database ${database} owner clf_test_owner`)
  adminUrl = withDatabase(superuserUrl, database, 'clf_test_owner', 'owner')
  appUrl = withDatabase(superuserUrl, database, 'clf_test_app', 'app-password')
  applied = await migrate(adminUrl, appUrl)

  uploadDir = await mkdtemp(join(tmpdir(), 'clf-uploads-'))
  const config: Config = {
    databaseUrl: appUrl, appUrl: ORIGIN, host: '127.0.0.1', port: 0, uploadDir,
    production: false, trustProxy: true, smtp: null,
  }
  app = createApp(config, async (to, _subject, text) => void mails.push({ to, text }))
  await new Promise<void>((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`
}, 180_000)

afterAll(async () => {
  await app?.close()
  if (superuserUrl) await sql(superuserUrl, `drop database if exists ${database} with (force)`).catch(() => {})
  await stopPostgres()
  if (uploadDir) await rm(uploadDir, { recursive: true, force: true })
}, 60_000)

/** One browser: keeps its cookie between requests. */
function visitor(ip: string = randomUUID()) {
  let cookie = ''
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const raw = body instanceof Buffer
    const response = await fetch(base + path, {
      method,
      headers: { Origin: ORIGIN, Cookie: cookie, 'X-Real-IP': ip, ...headers },
      body: body === undefined ? undefined : raw ? new Uint8Array(body) : JSON.stringify(body),
    })
    const set = response.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0]
    const data = response.headers.get('content-type')?.includes('json') ? await response.json() : null
    return { status: response.status, data, headers: response.headers }
  }
  return Object.assign(call, { cookie: () => cookie })
}
type Visitor = ReturnType<typeof visitor>

const linkToken = (email: string) => mails.filter((mail) => mail.to === email).at(-1)!.text.match(/token=([\w-]+)/)![1]

async function student(name: string) {
  const user = visitor()
  const email = `${name}.${randomUUID().slice(0, 8)}@example.com`
  expect((await user('POST', '/api/auth/register', { fullName: name, email, password: 'first-password' })).status).toBe(200)
  const confirmed = await user('POST', '/api/auth/confirm', { token: linkToken(email) })
  expect(confirmed.status).toBe(200)
  return { api: user, email, id: confirmed.data.user.id as string }
}

const upload = async (user: Visitor, bucket = 'found-items') => (await user('POST', `/api/uploads/${bucket}`, PNG)).data.url as string

async function foundItem(user: Visitor, title = 'Black headphones') {
  const response = await user('POST', '/api/items', {
    title, description: 'Found next to the window in the library.', category: 'Electronics', kind: 'found',
    image_url: await upload(user), location_found: 'Library', date_found: '2026-12-01',
    verification_question: 'What sticker is on it?', verification_answer: 'Panda',
  })
  expect(response.status).toBe(200)
  return response.data
}

const titles = async (user: Visitor, query = '') => (await user('GET', `/api/items?${query}`)).data.items.map((item: { title: string }) => item.title)

describe('database', () => {
  it('applies every migration once, as a database owner that is not a superuser', async () => {
    expect(applied[0]).toBe('0000_compat.sql')
    expect(applied.at(-1)).toBe('0013_local_uploads.sql')
    expect(applied).toHaveLength(14)
    expect(await migrate(adminUrl, appUrl)).toEqual([])
  })

  it('gives the app login no way around row level security', async () => {
    await expect(sql(appUrl, 'select * from public.found_items')).rejects.toThrow(/permission denied/)
    await expect(sql(appUrl, 'select * from public.item_answers')).rejects.toThrow(/permission denied/)
    const unsafe = createPool(adminUrl)
    await expect(assertSafeRole(unsafe)).rejects.toThrow(/restricted app login/)
    await unsafe.end()
    await expect(assertSafeRole(app.db)).resolves.toBeUndefined()
  })
})

describe('accounts', () => {
  it('needs a confirmed address, uses each link once and keeps only hashes', async () => {
    const user = visitor()
    const email = 'new.student@example.com'
    await user('POST', '/api/auth/register', { fullName: 'New Student', email, password: 'first-password' })

    expect((await user('POST', '/api/auth/login', { email, password: 'first-password' })).data.message).toBe('email not confirmed')
    expect((await user('POST', '/api/auth/login', { email, password: 'wrong-password' })).data.message).toBe('invalid login credentials')

    const token = linkToken(email)
    const confirmed = await user('POST', '/api/auth/confirm', { token })
    expect(confirmed.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax/)
    expect((await visitor()('POST', '/api/auth/confirm', { token })).status).toBe(400)
    expect((await user('GET', '/api/profile')).data).toMatchObject({ full_name: 'New Student', is_admin: false })

    const stored = await sql(superuserUrl && withDatabase(superuserUrl, database), `select
      (select count(*) from auth.users where encrypted_password like '%first-password%')::int as passwords,
      (select count(*) from auth.sessions where token_hash = $1)::int as raw_tokens`, [user.cookie().split('=')[1]])
    expect(stored.rows[0]).toEqual({ passwords: 0, raw_tokens: 0 })

    await user('POST', '/api/auth/logout')
    expect((await user('GET', '/api/profile')).status).toBe(401)
  })

  it('answers the same for taken and unknown addresses', async () => {
    const known = await student('known')
    const taken = await visitor()('POST', '/api/auth/register', { fullName: 'Someone', email: known.email, password: 'other-password' })
    expect(taken).toMatchObject({ status: 200, data: {} })
    // The existing password is untouched.
    expect((await visitor()('POST', '/api/auth/login', { email: known.email, password: 'first-password' })).status).toBe(200)
    expect(await visitor()('POST', '/api/auth/forgot', { email: 'nobody@example.com' })).toMatchObject({ status: 200, data: {} })
    expect(mails.some((mail) => mail.to === 'nobody@example.com')).toBe(false)
  })

  it('resets a password once and signs every device out', async () => {
    const user = await student('reset')
    await visitor()('POST', '/api/auth/forgot', { email: user.email })
    const token = linkToken(user.email)
    expect((await visitor()('POST', '/api/auth/reset/check', { token })).data).toEqual({ valid: true })
    expect((await visitor()('POST', '/api/auth/reset', { token, password: 'first-password' })).data.message).toBe('new password should be different')
    expect((await visitor()('POST', '/api/auth/reset', { token, password: 'second-password' })).status).toBe(200)
    expect((await visitor()('POST', '/api/auth/reset', { token, password: 'third-password' })).status).toBe(400)
    expect((await user.api('GET', '/api/profile')).status).toBe(401)
    expect((await user.api('POST', '/api/auth/login', { email: user.email, password: 'second-password' })).status).toBe(200)

    expect((await user.api('POST', '/api/auth/password', { password: 'fourth-password' })).status).toBe(200)
    expect((await user.api('GET', '/api/profile')).status).toBe(200)
  })

  it('refuses other origins and repeated password guesses', async () => {
    const user = await student('guarded')
    expect((await user.api('POST', '/api/auth/logout', {}, { Origin: 'https://evil.example' })).status).toBe(403)
    expect((await user.api('GET', '/api/profile')).status).toBe(200)

    const attacker = visitor('203.0.113.9')
    const statuses = []
    for (let i = 0; i < 11; i++) statuses.push((await attacker('POST', '/api/auth/login', { email: user.email, password: 'guess-guess' })).status)
    expect(statuses.at(-1)).toBe(429)
  })

  it('does not let a client make itself an admin or change its e-mail', async () => {
    const user = await student('sneaky')
    await user.api('PATCH', '/api/profile', { full_name: 'Sneaky', is_admin: true, university_email: 'boss@example.com' })
    expect((await user.api('GET', '/api/profile')).data).toMatchObject({ full_name: 'Sneaky', is_admin: false, university_email: user.email })
  })
})

describe('claims', () => {
  it('keeps the answer private, lets only an admin decide, approves one claim and hides the returned item', async () => {
    const finder = await student('finder')
    const owner = await student('owner')
    const other = await student('other')
    const admin = await student('admin')
    await sql(withDatabase(superuserUrl, database), 'update public.profiles set is_admin = true where id = $1', [admin.id])

    const item = await foundItem(finder.api, 'Claimed headphones')
    expect(item.date_found).toBe('2026-12-01')
    expect(item.verification_answer).toBeNull()
    expect(await titles(owner.api, 'search=claimed')).toEqual(['Claimed headphones'])

    expect((await other.api('GET', `/api/item-answers?ids=${item.id}`)).data).toEqual([])
    expect((await admin.api('GET', `/api/item-answers?ids=${item.id}`)).data).toEqual([{ item_id: item.id, answer: 'Panda' }])

    expect((await finder.api('POST', '/api/claims', { itemId: item.id, answer: 'x' })).data.message).toBe('claim_own')
    expect((await owner.api('POST', '/api/claims', { itemId: item.id, answer: 'Panda' })).status).toBe(200)
    expect((await other.api('POST', '/api/claims', { itemId: item.id, answer: 'Cat' })).status).toBe(200)
    // Students see only their own claim.
    expect((await other.api('GET', '/api/claims')).data).toHaveLength(1)

    const claims = (await admin.api('GET', '/api/claims')).data as { id: string; claimant_id: string }[]
    const claimOf = (id: string) => claims.find((claim) => claim.claimant_id === id)!.id

    expect((await owner.api('POST', `/api/claims/${claimOf(owner.id)}/review`, { approve: true })).data.message).toBe('not_admin')
    expect((await finder.api('POST', `/api/items/${item.id}/close`)).data.message).toBe('not_admin')
    expect((await owner.api('POST', `/api/items/${item.id}/return`)).data.message).toBe('not_admin')

    expect((await admin.api('POST', `/api/claims/${claimOf(owner.id)}/review`, { approve: true })).status).toBe(200)
    expect((await admin.api('POST', `/api/claims/${claimOf(other.id)}/review`, { approve: true })).data.message).toBe('claim_taken')
    // The database itself allows one approved claim, whatever the code does.
    await expect(sql(withDatabase(superuserUrl, database), "update public.claims set status = 'Approved' where id = $1", [claimOf(other.id)]))
      .rejects.toThrow(/claims_one_approved_per_item/)

    expect((await admin.api('POST', `/api/items/${item.id}/return`)).status).toBe(200)
    expect(await titles(owner.api, 'search=claimed')).toEqual([])
    expect(await titles(finder.api, 'mineOnly=true')).toContain('Claimed headphones')
  })

  it('requires a question on a found item, and lets the owner close a lost report', async () => {
    const user = await student('poster')
    const post = {
      title: 'Silver keys', description: 'Two keys on a ring.', category: 'Keys', image_url: null,
      location_found: 'Gate', date_found: '2026-12-02',
    }
    expect((await user.api('POST', '/api/items', { ...post, kind: 'found', image_url: await upload(user.api) })).data.message).toBe('question_required')
    const lost = await user.api('POST', '/api/items', { ...post, kind: 'lost' })
    expect(lost.status).toBe(200)
    expect(await titles(user.api, 'kind=lost&from=2026-12-02&to=2026-12-02&location=gat')).toEqual(['Silver keys'])
    expect(await titles(user.api, 'kind=lost&search=%25')).toEqual([])
    expect((await user.api('GET', '/api/items/locations?kind=lost')).data).toEqual(['Gate'])
    expect((await user.api('POST', `/api/items/${lost.data.id}/close`)).data.status).toBe('Returned')
  })
})

describe('chat', () => {
  it('delivers messages both ways to the two participants only', async () => {
    const finder = await student('chatfinder')
    const asker = await student('chatasker')
    const stranger = await student('stranger')
    const item = await foundItem(finder.api)
    const { id } = (await asker.api('POST', '/api/conversations', { itemId: item.id })).data

    await asker.api('POST', `/api/conversations/${id}/messages`, { content: 'Is it mine?' })
    expect((await finder.api('GET', '/api/unread')).data).toEqual({ count: 1 })
    await finder.api('POST', `/api/conversations/${id}/read`)
    await finder.api('POST', `/api/conversations/${id}/messages`, { content: 'Tell me the sticker.' })

    const thread = (await asker.api('GET', `/api/conversations/${id}/messages`)).data
    expect(thread.map((message: { content: string; is_read: boolean }) => [message.content, message.is_read]))
      .toEqual([['Is it mine?', true], ['Tell me the sticker.', false]])
    expect((await asker.api('GET', '/api/conversations')).data[0]).toMatchObject({ id, unread_count: 1 })
    expect((await asker.api('GET', `/api/profiles?ids=${finder.id}`)).data[0]).toEqual({ id: finder.id, full_name: 'chatfinder', avatar_url: null })

    expect((await stranger.api('GET', `/api/conversations/${id}/messages`)).data).toEqual([])
    expect((await stranger.api('POST', `/api/conversations/${id}/messages`, { content: 'hi' })).status).toBe(403)
  })
})

describe('uploads and account deletion', () => {
  it('checks the file bytes and size, respects ownership and cleans up', async () => {
    const user = await student('uploader')
    const other = await student('intruder')
    expect((await user.api('POST', '/api/uploads/found-items', Buffer.from('<svg onload=alert(1)>'), { 'Content-Type': 'image/png' })).status).toBe(415)
    expect((await user.api('POST', '/api/uploads/avatars', Buffer.alloc(2 * 1024 * 1024 + 1, 0xff))).status).toBe(413)
    expect((await visitor()('POST', '/api/uploads/avatars', PNG)).status).toBe(401)

    const url = await upload(user.api)
    const avatar = await upload(user.api, 'avatars')
    const served = await fetch(base + url)
    expect(served.headers.get('content-type')).toBe('image/png')
    expect(Buffer.from(await served.arrayBuffer()).equals(PNG)).toBe(true)
    expect((await fetch(`${base}/uploads/found-items/..%2F..%2F.env`)).status).toBe(404)

    expect((await other.api('DELETE', '/api/uploads', { url })).status).toBe(403)
    expect((await other.api('PATCH', '/api/profile', { avatar_url: avatar })).status).toBe(400)
    expect((await user.api('PATCH', '/api/profile', { avatar_url: avatar })).status).toBe(200)

    const item = await foundItem(user.api)
    expect((await other.api('PATCH', `/api/items/${item.id}`, { title: 'Taken over' })).status).toBe(404)
    expect((await other.api('DELETE', `/api/items/${item.id}`)).status).toBe(404)

    expect((await user.api('DELETE', '/api/account')).status).toBe(200)
    expect(existsSync(join(uploadDir, 'found-items', user.id))).toBe(false)
    expect(existsSync(join(uploadDir, 'avatars', user.id))).toBe(false)
    expect((await fetch(base + url)).status).toBe(404)
    expect((await visitor()('POST', '/api/auth/login', { email: user.email, password: 'first-password' })).status).toBe(400)
  })
})

describe('edges', () => {
  it('answers bad requests without leaking anything', async () => {
    const user = await student('edges')
    expect((await user.api('GET', '/api/health')).data).toEqual({ ok: true })
    expect((await user.api('GET', '/api/auth/session')).data.user.id).toBe(user.id)
    expect((await visitor()('GET', '/api/auth/session')).data).toEqual({ user: null })
    expect((await visitor()('POST', '/api/auth/logout')).status).toBe(200)
    expect((await user.api('GET', '/api/nothing')).status).toBe(404)
    expect((await user.api('POST', '/api/claims', Buffer.from('{broken'))).data.message).toBe('invalid input')
    expect((await user.api('PATCH', '/api/profile', {})).status).toBe(400)
    expect((await user.api('GET', '/api/items/not-an-id')).status).toBe(400)
    expect((await user.api('GET', '/api/items?page=0')).status).toBe(400)
    expect((await user.api('GET', '/api/profiles')).data).toEqual([])
    expect((await user.api('POST', '/api/auth/password', { password: 'first-password' })).data.message).toBe('new password should be different')
    expect((await visitor()('POST', '/api/auth/reset/check', { token: 'unknown' })).data).toEqual({ valid: false })
  })

  it('reads, edits, sorts and soft deletes a post, and rejects values the tables forbid', async () => {
    const user = await student('editor')
    const item = await foundItem(user.api, 'Editable thing')
    await foundItem(user.api, 'Second thing')
    expect((await user.api('GET', `/api/items/${item.id}`)).data.title).toBe('Editable thing')
    expect((await user.api('GET', `/api/items/${randomUUID()}`)).data).toBeNull()
    expect((await user.api('GET', `/api/items/by-ids?ids=${item.id}`)).data).toHaveLength(1)
    expect((await titles(user.api, 'mineOnly=true&sort=oldest&category=Electronics'))).toEqual(['Editable thing', 'Second thing'])
    expect((await user.api('PATCH', `/api/items/${item.id}`, { title: 'Edited thing' })).data.title).toBe('Edited thing')
    expect((await user.api('PATCH', `/api/items/${item.id}`, { category: 'Boats' })).status).toBe(400)
    expect((await user.api('DELETE', `/api/items/${item.id}`)).data.status).toBe('Deleted')
    expect((await user.api('GET', '/api/claims/mine')).data).toEqual([])
    const url = await upload(user.api)
    expect((await fetch(base + url, { method: 'HEAD' })).headers.get('content-length')).toBe(String(PNG.length))
    expect((await user.api('DELETE', '/api/uploads', { url })).status).toBe(200)
    for (const bytes of [[0xff, 0xd8, 0xff, 0xe0], [...Buffer.from('RIFF0000WEBPVP8 ')]]) {
      expect((await user.api('POST', '/api/uploads/found-items', Buffer.from(bytes))).status).toBe(200)
    }
  })

  it('lets the latest sign-up win while an address is unconfirmed, and survives a mail outage', async () => {
    const email = 'pending@example.com'
    const body = { fullName: 'Pending', email, password: 'first-password' }
    await visitor()('POST', '/api/auth/register', body)
    await visitor()('POST', '/api/auth/register', { ...body, password: 'newest-password' })
    expect((await visitor()('POST', '/api/auth/confirm', { token: linkToken(email) })).status).toBe(200)
    expect((await visitor()('POST', '/api/auth/login', { email, password: 'newest-password' })).status).toBe(200)

    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = createApp(
      { databaseUrl: appUrl, appUrl: ORIGIN, host: '127.0.0.1', port: 0, uploadDir, production: false, trustProxy: false, smtp: null },
      async () => {
        throw new Error('mail server down')
      },
    )
    await new Promise<void>((resolve) => broken.server.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${(broken.server.address() as AddressInfo).port}`
    const response = await fetch(`${url}/api/auth/forgot`, { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify({ email }) })
    expect(response.status).toBe(200)
    await vi.waitFor(() => expect(log).toHaveBeenCalledWith('Could not send e-mail:', 'mail server down'))
    // An unexpected failure is logged and answered without details.
    await broken.db.end()
    expect(await (await fetch(`${url}/api/health`)).json()).toEqual({ message: 'unexpected error' })
    broken.server.closeAllConnections()
    broken.server.close()
    log.mockRestore()
  })
})

describe('command line', () => {
  const script = (name: string) => fileURLToPath(new URL(`../../server/${name}`, import.meta.url))
  /** Runs a script file in this process; process.exit becomes a thrown "exit N". */
  async function run(name: string, args: string[], env: Record<string, string>) {
    const argv = process.argv
    process.argv = [argv[0], script(name), ...args]
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value)
    const output: string[] = []
    const log = vi.spyOn(console, 'log').mockImplementation((line) => void output.push(String(line)))
    const error = vi.spyOn(console, 'error').mockImplementation((line) => void output.push(String(line)))
    const exit = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`exit ${code}`)
    })
    try {
      vi.resetModules()
      await import(/* @vite-ignore */ `../../server/${name}`)
    } catch (failure) {
      output.push((failure as Error).message)
    } finally {
      process.argv = argv
      vi.unstubAllEnvs()
      for (const spy of [log, error, exit]) spy.mockRestore()
    }
    return output.join('\n')
  }

  it('make-admin promotes a registered student', async () => {
    const user = await student('promoted')
    const env = { DATABASE_ADMIN_URL: adminUrl }
    expect(await run('make-admin.ts', [], env)).toContain('Usage')
    expect(await run('make-admin.ts', ['nobody@example.com'], env)).toContain('No account')
    expect(await run('make-admin.ts', [user.email.toUpperCase()], env)).toContain('is now a Student Affairs admin')
    expect((await user.api('GET', '/api/profile')).data.is_admin).toBe(true)
  })

  it('migrate reports an up to date database, and rolls back a migration that fails', async () => {
    expect(await run('migrate.ts', [], { DATABASE_ADMIN_URL: adminUrl, DATABASE_URL: appUrl })).toContain('up to date')

    const broken = `${database}_broken`
    await sql(superuserUrl, `create database ${broken} owner clf_test_owner`)
    const url = withDatabase(superuserUrl, broken, 'clf_test_owner', 'owner')
    await sql(url, 'create table public.profiles (id int)')
    await expect(migrate(url, appUrl)).rejects.toThrow(/^Migration .*\.sql failed/)
    expect((await sql(url, 'select name from app.migrations')).rows.map((row) => row.name)).toEqual(['0000_compat.sql'])
    await sql(superuserUrl, `drop database ${broken} with (force)`)
    // Creating and dropping a database takes seconds on a slow disk.
  }, 30_000)

  it('the server entry starts on the configured port and stops on a signal', async () => {
    const handlers: Record<string, () => void> = {}
    const once = vi.spyOn(process, 'once').mockImplementation((signal, handler) => {
      handlers[signal as string] = handler as () => void
      return process
    })
    const output: string[] = []
    const log = vi.spyOn(console, 'log').mockImplementation((line) => void output.push(String(line)))
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)
    for (const [key, value] of Object.entries({ DATABASE_URL: appUrl, APP_URL: ORIGIN, APP_ENV: 'test', PORT: '0', SMTP_HOST: '' })) {
      vi.stubEnv(key, value)
    }
    vi.resetModules()
    await import('../../server/index.ts')
    await vi.waitFor(() => expect(output.join()).toContain('SMTP is not set'))
    handlers.SIGTERM()
    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(0))
    vi.unstubAllEnvs()
    for (const spy of [once, log, exit]) spy.mockRestore()
  })
})
