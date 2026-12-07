import nodemailer from 'nodemailer'
import type { Config } from './config.ts'

export type SendMail = (to: string, subject: string, text: string) => Promise<void>

export function createMailer(smtp: Config['smtp']): SendMail {
  if (!smtp) {
    return async (to, subject, text) => console.log(`\n--- e-mail to ${to}: ${subject} ---\n${text}\n---\n`)
  }
  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    // Never send the password or a reset link over a plain connection to a remote server.
    requireTLS: smtp.port !== 465 && !['localhost', '127.0.0.1'].includes(smtp.host),
    auth: smtp.user ? { user: smtp.user, pass: smtp.password } : undefined,
  })
  return async (to, subject, text) => {
    await transport.sendMail({ from: smtp.from, to, subject, text })
  }
}
