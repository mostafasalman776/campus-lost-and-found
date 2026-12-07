import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import type { Config } from './config.ts'
import { transaction, type Db } from './db.ts'
import { HttpError, json, type RateLimit, type Route, type User } from './http.ts'
import type { SendMail } from './mail.ts'

const COOKIE = 'clf_session'
const SESSION_DAYS = 30

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  )

async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`
}

async function verifyPassword(password: string, stored: string) {
  const [salt, key] = stored.split(':')
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), Buffer.from(key, 'hex'))
}

const newToken = () => randomBytes(32).toString('base64url')
const sha256 = (token: string) => createHash('sha256').update(token).digest('hex')

const sessionToken = (req: IncomingMessage) =>
  req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)

/** An empty token removes the cookie. */
export function setSessionCookie(res: ServerResponse, config: Config, token: string) {
  const age = token ? SESSION_DAYS * 86_400 : 0
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${config.production ? '; Secure' : ''}`)
}

export async function currentUser(db: Db, req: IncomingMessage): Promise<User | null> {
  const token = sessionToken(req)
  if (!token) return null
  const { rows } = await db.query(
    'select u.id, u.email from auth.sessions s join auth.users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()',
    [sha256(token)],
  )
  return rows[0] ?? null
}

const email = z.string().trim().toLowerCase().pipe(z.email().max(254))
const password = z.string().min(8).max(200)
const token = z.string().min(1).max(200)

export function authRoutes(db: Db, config: Config, sendMail: SendMail, limit: RateLimit): Route[] {
  // Unknown addresses are checked against this, so they take as long as known ones.
  const dummyHash = hashPassword(newToken())

  const startSession = async (res: ServerResponse, userId: string) => {
    const value = newToken()
    await db.query('delete from auth.sessions where user_id = $1 and expires_at <= now()', [userId])
    await db.query(
      'insert into auth.sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))',
      [sha256(value), userId, SESSION_DAYS],
    )
    setSessionCookie(res, config, value)
  }

  /** Not awaited: a slow mail server must not reveal whether the address has an account. */
  const mail = (to: string, subject: string, text: string) => {
    void sendMail(to, subject, text).catch((error) => console.error('Could not send e-mail:', error.message))
  }

  const mailLink = async (userId: string, to: string, kind: 'confirm' | 'reset') => {
    const value = newToken()
    await db.query('delete from auth.tokens where user_id = $1 and kind = $2', [userId, kind])
    await db.query(
      'insert into auth.tokens (token_hash, user_id, kind, expires_at) values ($1, $2, $3, now() + make_interval(hours => $4))',
      [sha256(value), userId, kind, kind === 'confirm' ? 24 : 1],
    )
    if (kind === 'confirm') {
      mail(to, 'Confirm your Campus Lost & Found account', `Confirm your e-mail (valid for 24 hours):\nأكّد بريدك الإلكتروني (الرابط صالح لمدة 24 ساعة):\n\n${config.appUrl}/auth/callback?token=${value}\n\nIgnore this message if you did not sign up.`)
    } else {
      mail(to, 'Reset your Campus Lost & Found password', `Choose a new password (valid for 1 hour):\nاختر كلمة مرور جديدة (الرابط صالح لمدة ساعة):\n\n${config.appUrl}/reset-password?token=${value}\n\nIgnore this message if you did not ask for it.`)
    }
  }

  const post = (path: RegExp, handle: Route['handle'], isPublic = true): Route => ({ method: 'POST', path, public: isPublic, handle })

  return [
    {
      method: 'GET',
      path: /^\/api\/auth\/session$/,
      public: true,
      handle: async ({ user }) => ({ user }),
    },

    post(/^\/api\/auth\/register$/, async (context) => {
      limit(`register:${context.ip}`, 30)
      const body = await json(context, z.object({ fullName: z.string().trim().min(2).max(120), email, password }))
      limit(`mail:${body.email}`, 5)
      const hash = await hashPassword(body.password)
      const meta = JSON.stringify({ full_name: body.fullName })

      // The answer is the same whether or not the address is taken.
      const created = await db.query(
        'insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, $2, $3) on conflict (email) do nothing returning id',
        [body.email, hash, meta],
      )
      let userId: string | undefined = created.rows[0]?.id
      if (!userId) {
        // Never confirmed: the latest sign-up wins, so nobody can squat an address.
        const retry = await db.query(
          'update auth.users set encrypted_password = $2, raw_user_meta_data = $3 where email = $1 and email_confirmed_at is null returning id',
          [body.email, hash, meta],
        )
        userId = retry.rows[0]?.id
      }
      if (userId) await mailLink(userId, body.email, 'confirm')
      else mail(body.email, 'You already have an account', `Someone tried to sign up with this address. Sign in at ${config.appUrl}/login or reset your password at ${config.appUrl}/forgot-password.`)
      return {}
    }),

    post(/^\/api\/auth\/confirm$/, async (context) => {
      limit(`token:${context.ip}`, 60)
      const body = await json(context, z.object({ token }))
      // Deleting and reading in one statement makes the link single use.
      const used = await db.query(
        "delete from auth.tokens where token_hash = $1 and kind = 'confirm' and expires_at > now() returning user_id",
        [sha256(body.token)],
      )
      if (!used.rows[0]) throw new HttpError(400, 'invalid link')
      const { rows } = await db.query(
        'update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1 returning id, email',
        [used.rows[0].user_id],
      )
      await startSession(context.res, rows[0].id)
      return { user: rows[0] }
    }),

    post(/^\/api\/auth\/login$/, async (context) => {
      limit(`login:${context.ip}`, 100)
      const body = await json(context, z.object({ email, password: z.string().min(1).max(200) }))
      limit(`login:${context.ip}:${body.email}`, 10)
      const { rows } = await db.query('select id, email, encrypted_password, email_confirmed_at from auth.users where email = $1', [body.email])
      const account = rows[0]
      const matches = await verifyPassword(body.password, account?.encrypted_password ?? (await dummyHash))
      if (!account || !matches) throw new HttpError(400, 'invalid login credentials')
      if (!account.email_confirmed_at) throw new HttpError(400, 'email not confirmed')
      await startSession(context.res, account.id)
      return { user: { id: account.id, email: account.email } }
    }),

    post(/^\/api\/auth\/logout$/, async ({ req, res }) => {
      const value = sessionToken(req)
      if (value) await db.query('delete from auth.sessions where token_hash = $1', [sha256(value)])
      setSessionCookie(res, config, '')
      return {}
    }),

    post(/^\/api\/auth\/forgot$/, async (context) => {
      limit(`forgot:${context.ip}`, 30)
      const body = await json(context, z.object({ email }))
      limit(`mail:${body.email}`, 5)
      const { rows } = await db.query('select id from auth.users where email = $1', [body.email])
      if (rows[0]) await mailLink(rows[0].id, body.email, 'reset')
      return {}
    }),

    post(/^\/api\/auth\/reset\/check$/, async (context) => {
      limit(`token:${context.ip}`, 60)
      const body = await json(context, z.object({ token }))
      const { rowCount } = await db.query(
        "select 1 from auth.tokens where token_hash = $1 and kind = 'reset' and expires_at > now()",
        [sha256(body.token)],
      )
      return { valid: Boolean(rowCount) }
    }),

    post(/^\/api\/auth\/reset$/, async (context) => {
      limit(`token:${context.ip}`, 60)
      const body = await json(context, z.object({ token, password }))
      const hash = await hashPassword(body.password)
      await transaction(db, async (client) => {
        const used = await client.query(
          "delete from auth.tokens where token_hash = $1 and kind = 'reset' and expires_at > now() returning user_id",
          [sha256(body.token)],
        )
        if (!used.rows[0]) throw new HttpError(400, 'invalid link')
        const userId = used.rows[0].user_id
        const { rows } = await client.query('select encrypted_password from auth.users where id = $1', [userId])
        // Throwing rolls back, so the link still works for a second try.
        if (await verifyPassword(body.password, rows[0].encrypted_password)) throw new HttpError(400, 'new password should be different')
        // Following the link also proves the address is theirs.
        await client.query(
          'update auth.users set encrypted_password = $2, email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1',
          [userId, hash],
        )
        await client.query('delete from auth.sessions where user_id = $1', [userId])
        await client.query('delete from auth.tokens where user_id = $1', [userId])
      })
      setSessionCookie(context.res, config, '')
      return {}
    }),

    post(/^\/api\/auth\/password$/, async (context) => {
      const user = context.user!
      limit(`password:${user.id}`, 10)
      const body = await json(context, z.object({ password }))
      const { rows } = await db.query('select encrypted_password from auth.users where id = $1', [user.id])
      if (await verifyPassword(body.password, rows[0].encrypted_password)) throw new HttpError(400, 'new password should be different')
      await db.query('update auth.users set encrypted_password = $2 where id = $1', [user.id, await hashPassword(body.password)])
      // Signs out every other device, then keeps this one signed in.
      await db.query('delete from auth.sessions where user_id = $1', [user.id])
      await db.query('delete from auth.tokens where user_id = $1', [user.id])
      await startSession(context.res, user.id)
      return {}
    }, false),
  ]
}
