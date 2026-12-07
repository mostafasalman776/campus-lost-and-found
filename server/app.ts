import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { dataRoutes } from './api.ts'
import { authRoutes, currentUser } from './auth.ts'
import type { Config } from './config.ts'
import { createPool } from './db.ts'
import { createRateLimiter, HttpError, type Route } from './http.ts'
import { createMailer, type SendMail } from './mail.ts'
import { serveUpload, uploadRoutes } from './uploads.ts'

/** Database errors the client may be told about. P0001 carries the rule codes raised by the migrations. */
function fromDatabase(error: { code?: string; message: string }): HttpError | null {
  if (error.code === 'P0001') return new HttpError(400, error.message)
  if (error.code === '23505') return new HttpError(409, 'duplicate key value')
  if (error.code === '42501') return new HttpError(403, 'forbidden by row-level security')
  if (['22001', '22007', '22008', '22P02', '23502', '23503', '23514'].includes(error.code ?? '')) return new HttpError(400, 'invalid input')
  return null
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(body ?? null))
}

export function createApp(config: Config, sendMail: SendMail = createMailer(config.smtp)) {
  const db = createPool(config.databaseUrl)
  const limit = createRateLimiter()
  const origin = new URL(config.appUrl).origin
  const health: Route = {
    method: 'GET',
    path: /^\/api\/health$/,
    public: true,
    async handle() {
      await db.query('select 1')
      return { ok: true }
    },
  }
  const routes = [
    health,
    ...authRoutes(db, config, sendMail, limit),
    ...uploadRoutes(config.uploadDir, limit),
    ...dataRoutes(db, config),
  ]

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const method = req.method ?? 'GET'
    if (url.pathname.startsWith('/uploads/') && (method === 'GET' || method === 'HEAD')) {
      return serveUpload(config.uploadDir, url.pathname, req, res)
    }

    // A page on another site cannot forge this header, which blocks cross-site requests.
    if (method !== 'GET' && method !== 'HEAD' && req.headers.origin !== origin) throw new HttpError(403, 'forbidden origin')

    let params: string[] = []
    const route = routes.find((candidate) => {
      const match = candidate.method === method && candidate.path.exec(url.pathname)
      if (match) params = match.slice(1)
      return Boolean(match)
    })
    if (!route) throw new HttpError(404, 'not found')

    const user = await currentUser(db, req)
    if (!route.public && !user) throw new HttpError(401, 'authentication required')
    const ip = (config.trustProxy && String(req.headers['x-real-ip'] ?? '')) || req.socket.remoteAddress || ''

    send(res, 200, await route.handle({ req, res, url, params, user, ip }))
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((error) => {
      const known = error instanceof HttpError ? error : fromDatabase(error)
      if (!known) console.error(error)
      if (res.headersSent) res.destroy()
      else send(res, known?.status ?? 500, { message: known?.message ?? 'unexpected error' })
    })
  })

  return {
    server,
    db,
    async close() {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      await db.end()
    },
  }
}
