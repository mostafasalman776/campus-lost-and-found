import type { IncomingMessage, ServerResponse } from 'node:http'
import type { z } from 'zod'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type User = { id: string; email: string }

export type Context = {
  req: IncomingMessage
  res: ServerResponse
  url: URL
  /** Capture groups of the route's pattern. */
  params: string[]
  user: User | null
  ip: string
}

export type Route = {
  method: string
  path: RegExp
  /** Signed-in users only, unless public. */
  public?: boolean
  handle: (context: Context) => Promise<unknown>
}

export function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      // Keep draining a slightly oversized body so the client receives the 413.
      if (size <= limit) chunks.push(chunk)
      else if (size > limit * 4) req.destroy()
    })
    req.on('end', () => (size > limit ? reject(new HttpError(413, 'too large')) : resolve(Buffer.concat(chunks))))
    req.on('error', reject)
  })
}

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value)
  if (!result.success) throw new HttpError(400, 'invalid input')
  return result.data
}

export async function json<T extends z.ZodType>(context: Context, schema: T): Promise<z.output<T>> {
  const text = (await readBody(context.req, 64 * 1024)).toString('utf8')
  let value: unknown
  try {
    value = JSON.parse(text || '{}')
  } catch {
    throw new HttpError(400, 'invalid input')
  }
  return parse(schema, value)
}

/**
 * Fixed window counter in memory.
 * shortcut: resets on restart and is per process; use a shared store if the app ever runs more than once.
 */
export function createRateLimiter(windowMs = 15 * 60_000) {
  const hits = new Map<string, { count: number; reset: number }>()
  return (key: string, max: number) => {
    const now = Date.now()
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k)
    let entry = hits.get(key)
    if (!entry || entry.reset <= now) hits.set(key, (entry = { count: 0, reset: now + windowMs }))
    if (++entry.count > max) throw new HttpError(429, 'rate limit')
  }
}

export type RateLimit = ReturnType<typeof createRateLimiter>
