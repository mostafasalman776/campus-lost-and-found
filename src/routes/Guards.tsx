import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { PageLoader } from '@/components/ui/Feedback'
import { ROUTES } from './paths'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  const { t } = useTranslation()

  if (loading) return <PageLoader label={t('common.loading')} />
  if (!session) return <Navigate to={ROUTES.login} replace state={{ from: location.pathname }} />
  return <>{children}</>
}

/** Hides admin pages. The data itself is protected by row level security. */
export function AdminRoute({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  return profile?.isAdmin ? <>{children}</> : <Navigate to={ROUTES.home} replace />
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { session, loading, passwordRecovery } = useAuth()
  const location = useLocation()
  const { t } = useTranslation()

  if (loading) return <PageLoader label={t('common.loading')} />
  // A password-recovery link creates a signed-in session before this route
  // renders, so it must be allowed through to the reset form.
  if (session && !passwordRecovery && location.pathname !== ROUTES.authCallback) {
    const from = (location.state as { from?: string } | null)?.from ?? ROUTES.home
    return <Navigate to={from} replace />
  }
  return <>{children}</>
}
