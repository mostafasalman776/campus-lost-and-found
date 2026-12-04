import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'
import { authService } from '@/features/auth/services/authService'
import { profileService } from '@/features/settings/services/profileService'
import type { Profile } from '@/types/models'
import { useLanguage } from './LanguageContext'

type AuthContextValue = {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  /** True while the user is in a password-recovery session. */
  passwordRecovery: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (fullName: string, email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  /** Clears the local session without calling Auth (used after account deletion,
   *  when the server-side user no longer exists). */
  clearSession: () => void
  sendPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  exchangeCodeForSession: (code: string) => Promise<void>
  refreshProfile: () => Promise<void>
  setProfile: (profile: Profile | null) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const { setLanguage } = useLanguage()
  const loadedUserId = useRef<string | null>(null)

  const loadProfile = useCallback(
    async (userId: string) => {
      const nextProfile = await profileService.getProfile(userId)
      loadedUserId.current = userId
      setProfile(nextProfile)
      if (nextProfile) await setLanguage(nextProfile.preferredLanguage, false)
    },
    [setLanguage],
  )

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser()
    if (data.user) await loadProfile(data.user.id)
  }, [loadProfile])

  const clearSession = useCallback(() => {
    // Storage is the source of truth for supabase-js. Removing the keys avoids
    // a /logout request that would 403 after the auth user has been deleted.
    localStorage.removeItem('clf-auth')
    localStorage.removeItem('clf-auth-user')
    loadedUserId.current = null
    setSession(null)
    setProfile(null)
    setPasswordRecovery(false)
  }, [])

  useEffect(() => {
    let active = true

    const initialize = async () => {
      try {
        const { data } = await supabase.auth.getSession()
        if (!active) return
        setSession(data.session)
        if (data.session?.user) await loadProfile(data.session.user.id)
      } catch {
        // A failed profile fetch must not block the app shell.
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialize()

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!active) return
      setSession(nextSession)

      if (event === 'SIGNED_OUT') {
        loadedUserId.current = null
        setPasswordRecovery(false)
        setProfile(null)
        setLoading(false)
        return
      }
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (!nextSession?.user) {
        setProfile(null)
        setLoading(false)
        return
      }

      // Token refreshes must not flash the full-page loader or reapply a
      // profile language the user may have changed locally.
      if (event !== 'SIGNED_IN' && event !== 'USER_UPDATED') return
      // supabase-js repeats SIGNED_IN on tab focus; remounting the page would drop open forms.
      if (loadedUserId.current === nextSession.user.id) return

      setLoading(true)
      try {
        await loadProfile(nextSession.user.id)
      } finally {
        if (active) setLoading(false)
      }
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [loadProfile])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      passwordRecovery,
      signIn: authService.signIn,
      signUp: async (fullName, email, password) => {
        await authService.signUp(fullName, email, password)
      },
      signOut: authService.signOut,
      clearSession,
      sendPasswordReset: authService.sendPasswordReset,
      updatePassword: authService.updatePassword,
      exchangeCodeForSession: authService.exchangeCodeForSession,
      refreshProfile,
      setProfile,
    }),
    [session, profile, loading, passwordRecovery, refreshProfile, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
