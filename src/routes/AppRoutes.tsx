import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PageLoader } from '@/components/ui/Feedback'
import AppLayout from '@/layouts/AppLayout'
import { AuthLayout } from '@/features/auth/components/AuthLayout'
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './Guards'
import { ROUTES } from './paths'

const HomePage = lazy(() => import('@/features/home/pages/HomePage'))
const ChatPage = lazy(() => import('@/features/chat/pages/ChatPage'))
const SettingsPage = lazy(() => import('@/features/settings/pages/SettingsPage'))
const ClaimsPage = lazy(() => import('@/features/claims/ClaimsPage'))
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'))
const RegisterPage = lazy(() => import('@/features/auth/pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/ResetPasswordPage'))
const AuthCallbackPage = lazy(() => import('@/features/auth/pages/AuthCallbackPage'))
const NotFoundPage = lazy(() => import('@/features/home/pages/NotFoundPage'))

export function AppRoutes() {
  const { t } = useTranslation()
  const fallback = <PageLoader label={t('common.loading')} />

  return (
    <Suspense fallback={fallback}>
      <Routes>
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path={ROUTES.home} element={<HomePage />} />
          <Route path={ROUTES.chat} element={<ChatPage />} />
          <Route path={`${ROUTES.chat}/:conversationId`} element={<ChatPage />} />
          <Route path={ROUTES.settings} element={<SettingsPage />} />
          <Route path={ROUTES.claims} element={<AdminRoute><ClaimsPage /></AdminRoute>} />
        </Route>

        <Route element={<PublicOnlyRoute><AuthLayout /></PublicOnlyRoute>}>
          <Route path={ROUTES.login} element={<LoginPage />} />
          <Route path={ROUTES.register} element={<RegisterPage />} />
          <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
          <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
          <Route path={ROUTES.authCallback} element={<AuthCallbackPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
