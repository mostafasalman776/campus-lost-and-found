import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { authService, type SessionUser } from '@/features/auth/services/authService'
import { profileService } from '@/features/settings/services/profileService'
import { setSignedOutHandler } from '@/lib/api/client'
import { ROUTES } from '@/routes/paths'
import type { Profile } from '@/types/models'
import { useLanguage } from './LanguageContext'

type Session = { user: SessionUser }

type AuthContextValue = {
  session: Session | null
  user: SessionUser | null
  profile: Profile | null
  loading: boolean
  /** True while the page was opened from a valid password-reset link. */
  passwordRecovery: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (fullName: string, email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  /** Clears the local session without calling the server (used after account deletion). */
  clearSession: () => void
  sendPasswordReset: (email: string) => Promise<void>
  /** Sets the new password using the token from the reset link. */
  updatePassword: (password: string) => Promise<void>
  refreshProfile: () => Promise<void>
  setProfile: (profile: Profile | null) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** The token of an e-mail link, if this page load came from one. */
const linkToken = (path: string) =>
  window.location.pathname === path ? new URLSearchParams(window.location.search).get('token') : null

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [resetToken] = useState(() => linkToken(ROUTES.resetPassword))
  const { setLanguage } = useLanguage()
  const startup = useRef<Promise<void> | null>(null)

  const refreshProfile = useCallback(async () => {
    const nextProfile = await profileService.getProfile()
    setProfile(nextProfile)
    if (nextProfile) await setLanguage(nextProfile.preferredLanguage, false)
  }, [setLanguage])

  const signedIn = useCallback(
    async (user: SessionUser) => {
      // The profile loads first, so admin pages never see a session without it.
      // A failed profile fetch must not block the app shell.
      await refreshProfile().catch(() => undefined)
      setSession({ user })
    },
    [refreshProfile],
  )

  const clearSession = useCallback(() => {
    setSession(null)
    setProfile(null)
    setPasswordRecovery(false)
  }, [])

  useEffect(() => {
    setSignedOutHandler(() => {
      setSession(null)
      setProfile(null)
    })
  }, [])

  useEffect(() => {
    // Runs once even when StrictMode mounts twice: e-mail links work only once.
    startup.current ??= (async () => {
      try {
        const confirmToken = linkToken(ROUTES.authCallback)
        if (confirmToken) await authService.confirmEmail(confirmToken).catch(() => undefined)
        const user = await authService.getSession()
        if (user) await signedIn(user)
        if (resetToken) setPasswordRecovery(await authService.checkResetToken(resetToken))
      } catch {
        // The server is unreachable: show the signed-out screens.
      } finally {
        setLoading(false)
      }
    })()
  }, [signedIn, resetToken])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      passwordRecovery,
      signIn: async (email, password) => signedIn(await authService.signIn(email, password)),
      signUp: authService.signUp,
      signOut: async () => {
        await authService.signOut()
        clearSession()
      },
      clearSession,
      sendPasswordReset: authService.sendPasswordReset,
      updatePassword: (password) => authService.resetPassword(resetToken ?? '', password),
      refreshProfile,
      setProfile,
    }),
    [session, profile, loading, passwordRecovery, resetToken, signedIn, refreshProfile, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
