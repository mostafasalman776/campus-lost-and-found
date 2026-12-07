import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, rm, stat, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { z } from 'zod'
import { HttpError, json, readBody, type RateLimit, type Route } from './http.ts'

/** Same limits as the buckets declared in 0003. */
const MAX_BYTES = { 'found-items': 5 * 1024 * 1024, avatars: 2 * 1024 * 1024 }
type Bucket = keyof typeof MAX_BYTES
const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

/** The only shape of path ever read or deleted, so a request cannot leave the upload folder. */
const FILE = /^\/uploads\/(found-items|avatars)\/([0-9a-f-]{36})\/([0-9a-f-]{36}\.(jpg|png|webp))$/

/** The type comes from the first bytes of the file, never from its name or headers. */
function imageType(data: Buffer): keyof typeof TYPES | null {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  return null
}

export async function removeUserFiles(uploadDir: string, userId: string) {
  for (const bucket of Object.keys(MAX_BYTES)) {
    await rm(join(uploadDir, bucket, userId), { recursive: true, force: true })
  }
}

export async function serveUpload(uploadDir: string, path: string, req: IncomingMessage, res: ServerResponse) {
  const match = FILE.exec(path)
  const file = match && join(uploadDir, match[1], match[2], match[3])
  const info = file ? await stat(file).catch(() => null) : null
  if (!match || !file || !info) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': TYPES[match[4] as keyof typeof TYPES],
    'Content-Length': info.size,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  })
  if (req.method === 'HEAD') res.end()
  else await pipeline(createReadStream(file), res)
}

export function uploadRoutes(uploadDir: string, limit: RateLimit): Route[] {
  return [
    {
      method: 'POST',
      path: /^\/api\/uploads\/(found-items|avatars)$/,
      async handle({ req, params, user }) {
        limit(`upload:${user!.id}`, 30)
        const bucket = params[0] as Bucket
        const data = await readBody(req, MAX_BYTES[bucket])
        const type = imageType(data)
        if (!type) throw new HttpError(415, 'unsupported image')
        const name = `${randomUUID()}.${type}`
        await mkdir(join(uploadDir, bucket, user!.id), { recursive: true })
        await writeFile(join(uploadDir, bucket, user!.id, name), data, { flag: 'wx' })
        return { url: `/uploads/${bucket}/${user!.id}/${name}` }
      },
    },
    {
      method: 'DELETE',
      path: /^\/api\/uploads$/,
      async handle(context) {
        const { url } = await json(context, z.object({ url: z.string().max(300) }))
        const match = FILE.exec(url)
        if (!match || match[2] !== context.user!.id) throw new HttpError(403, 'forbidden by row-level security')
        await rm(join(uploadDir, match[1], match[2], match[3]), { force: true })
        return {}
      },
    },
  ]
}
