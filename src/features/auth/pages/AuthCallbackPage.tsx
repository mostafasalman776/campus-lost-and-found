import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PageLoader } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { ROUTES } from '@/routes/paths'

export default function AuthCallbackPage() {
  const { t } = useTranslation()
  const { session, loading } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const handled = useRef(false)

  // supabase-js consumes the URL fragment/query itself (detectSessionInUrl),
  // so the callback only needs to wait for the resulting session.
  useEffect(() => {
    if (handled.current || loading) return
    handled.current = true
    if (session) {
      toast.success('notifications.loginSuccess')
      navigate(ROUTES.home, { replace: true })
    }
  }, [loading, session, toast, navigate])

  if (!loading && !session) {
    return (
      <div className="text-center">
        <h1 className="text-[24px] font-semibold">{t('auth.callback.failed')}</h1>
        <Link to={ROUTES.login} className="mt-7 inline-block text-sm font-semibold text-brand hover:underline">
          {t('auth.login.submit')}
        </Link>
      </div>
    )
  }

  return (
    <div className="py-12">
      <h1 className="text-center text-[24px] font-semibold">{t('auth.callback.title')}</h1>
      <p className="mt-1.5 text-center text-sm text-muted">{t('auth.callback.subtitle')}</p>
      <PageLoader />
    </div>
  )
}
