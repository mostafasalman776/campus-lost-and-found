import type { ServerResponse } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSessionCookie } from '../server/auth.ts'
import { readConfig } from '../server/config.ts'
import { loadEnv, required } from '../server/env.ts'
import { createRateLimiter } from '../server/http.ts'
import { createMailer } from '../server/mail.ts'

const fs = vi.hoisted(() => ({ hasEnvFile: true }))
vi.mock('node:fs', async (original) => ({ ...(await original<typeof import('node:fs')>()), existsSync: () => fs.hasEnvFile }))

const smtp = vi.hoisted(() => ({ sendMail: vi.fn(), createTransport: vi.fn() }))
vi.mock('nodemailer', () => ({ default: { createTransport: smtp.createTransport.mockReturnValue(smtp) } }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('settings', () => {
  const base = () => {
    for (const name of ['APP_ENV', 'HOST', 'PORT', 'UPLOAD_DIR', 'TRUST_PROXY', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM']) {
      vi.stubEnv(name, '')
    }
    vi.stubEnv('DATABASE_URL', 'postgres://app@localhost/db')
    vi.stubEnv('APP_URL', 'http://localhost:5173/')
  }

  it('reads .env only when it exists, and names a missing value', () => {
    const load = vi.spyOn(process, 'loadEnvFile').mockImplementation(() => {})
    loadEnv()
    fs.hasEnvFile = false
    loadEnv()
    expect(load).toHaveBeenCalledTimes(1)
    vi.stubEnv('NOT_SET', '')
    expect(() => required('NOT_SET')).toThrow(/Set NOT_SET in .env/)
  })

  it('has development defaults', () => {
    base()
    expect(readConfig()).toMatchObject({ appUrl: 'http://localhost:5173', host: '127.0.0.1', port: 3001, production: false, trustProxy: false, smtp: null })
  })

  it('refuses production without a mail server', () => {
    base()
    vi.stubEnv('APP_ENV', 'production')
    expect(() => readConfig()).toThrow(/SMTP_HOST/)
    vi.stubEnv('SMTP_HOST', 'mail.example.com')
    expect(readConfig().smtp).toMatchObject({ port: 587, from: 'no-reply@localhost' })
    vi.stubEnv('SMTP_USER', 'app@example.com')
    expect(readConfig().smtp?.from).toBe('app@example.com')
  })
})

describe('mail', () => {
  it('prints the message when no mail server is set', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    await createMailer(null)('a@example.com', 'Hello', 'link')
    expect(log.mock.calls[0][0]).toContain('link')
  })

  it('insists on TLS for a remote server', async () => {
    const settings = { host: 'mail.example.com', port: 587, user: 'u', password: 'p', from: 'app@example.com' }
    await createMailer(settings)('a@example.com', 'Hello', 'text')
    expect(smtp.createTransport).toHaveBeenLastCalledWith(expect.objectContaining({ secure: false, requireTLS: true }))
    expect(smtp.sendMail).toHaveBeenCalledWith({ from: 'app@example.com', to: 'a@example.com', subject: 'Hello', text: 'text' })
    createMailer({ ...settings, port: 465 })
    expect(smtp.createTransport).toHaveBeenLastCalledWith(expect.objectContaining({ secure: true, requireTLS: false }))
    createMailer({ ...settings, host: 'localhost', user: '' })
    expect(smtp.createTransport).toHaveBeenLastCalledWith(expect.objectContaining({ requireTLS: false, auth: undefined }))
  })
})

describe('request limits and cookies', () => {
  it('blocks after the maximum and forgets after the window', () => {
    vi.useFakeTimers()
    const limit = createRateLimiter(1000)
    limit('a', 2)
    limit('a', 2)
    expect(() => limit('a', 2)).toThrow('rate limit')
    for (let i = 0; i < 10_001; i++) limit(`other${i}`, 2)
    vi.advanceTimersByTime(1001)
    expect(() => limit('a', 2)).not.toThrow()
  })

  it('marks the session cookie Secure in production and expires it on sign-out', () => {
    const res = { setHeader: vi.fn() }
    const config = { production: true } as Parameters<typeof setSessionCookie>[1]
    setSessionCookie(res as unknown as ServerResponse, config, '')
    expect(res.setHeader).toHaveBeenCalledWith('Set-Cookie', expect.stringMatching(/Max-Age=0; Secure$/))
  })
})
