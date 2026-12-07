import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { required } from './env.ts'

export type Config = {
  databaseUrl: string
  /** Public address of the web app. Used in e-mail links and for the Origin check. */
  appUrl: string
  host: string
  port: number
  uploadDir: string
  production: boolean
  /** Take the visitor's address from nginx's X-Real-IP. */
  trustProxy: boolean
  smtp: { host: string; port: number; user: string; password: string; from: string } | null
}

export function readConfig(): Config {
  const env = process.env
  const production = env.APP_ENV === 'production'
  const root = fileURLToPath(new URL('..', import.meta.url))

  // Without SMTP the links are printed to the console, which is only acceptable while developing.
  if (production) required('SMTP_HOST')

  return {
    databaseUrl: required('DATABASE_URL'),
    appUrl: required('APP_URL').replace(/\/+$/, ''),
    host: env.HOST || '127.0.0.1',
    port: Number(env.PORT || 3001),
    uploadDir: resolve(root, env.UPLOAD_DIR || 'uploads'),
    production,
    trustProxy: env.TRUST_PROXY === 'true',
    smtp: env.SMTP_HOST
      ? {
          host: env.SMTP_HOST,
          port: Number(env.SMTP_PORT || 587),
          user: env.SMTP_USER || '',
          password: env.SMTP_PASSWORD || '',
          from: env.MAIL_FROM || env.SMTP_USER || 'no-reply@localhost',
        }
      : null,
  }
}
