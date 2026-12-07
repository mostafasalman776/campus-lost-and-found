import { api } from '@/lib/api/client'

export type SessionUser = { id: string; email: string }

export const authService = {
  async getSession() {
    return (await api<{ user: SessionUser | null }>('GET', '/api/auth/session')).user
  },

  async signIn(email: string, password: string) {
    return (await api<{ user: SessionUser }>('POST', '/api/auth/login', { email: email.trim(), password })).user
  },

  async signUp(fullName: string, email: string, password: string) {
    await api('POST', '/api/auth/register', { fullName: fullName.trim(), email: email.trim(), password })
  },

  /** The link from the confirmation e-mail; it also signs the student in. */
  async confirmEmail(token: string) {
    await api('POST', '/api/auth/confirm', { token })
  },

  async signOut() {
    await api('POST', '/api/auth/logout')
  },

  async sendPasswordReset(email: string) {
    await api('POST', '/api/auth/forgot', { email: email.trim() })
  },

  async checkResetToken(token: string) {
    return (await api<{ valid: boolean }>('POST', '/api/auth/reset/check', { token })).valid
  },

  async resetPassword(token: string, password: string) {
    await api('POST', '/api/auth/reset', { token, password })
  },

  /** Change the password while signed in. */
  async updatePassword(password: string) {
    await api('POST', '/api/auth/password', { password })
  },
}
