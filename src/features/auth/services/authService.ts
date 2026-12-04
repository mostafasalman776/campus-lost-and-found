import { supabase } from '@/lib/supabase/client'
import { AppError, mapBackendError } from '@/services/errors'

const redirectTo = () => `${window.location.origin}/auth/callback`

export const authService = {
  async signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw mapBackendError(error)
  },

  async signUp(fullName: string, email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: redirectTo(),
      },
    })
    if (error) throw mapBackendError(error)
    if (!data.user) throw new AppError('errors.unexpected')
    return data.user
  },

  async signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw mapBackendError(error)
  },

  async sendPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw mapBackendError(error)
  },

  async updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw mapBackendError(error)
  },

  async exchangeCodeForSession(code: string) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) throw mapBackendError(error)
  },

  async getAccessToken() {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  },
}
