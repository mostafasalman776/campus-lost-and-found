import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageLoader } from '@/components/ui/Feedback'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { ROUTES } from '@/routes/paths'
import { notifyError } from '@/utils/notify'
import { resetPasswordSchema, type ResetPasswordValues } from '../types/schemas'

export default function ResetPasswordPage() {
  const { t } = useTranslation()
  const { updatePassword, signOut, passwordRecovery, loading } = useAuth()
  const toast = useToast()
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema((key, values) => (values ? t(key, values) : t(key)))),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const onSubmit = async (values: ResetPasswordValues) => {
    setSubmitting(true)
    try {
      await updatePassword(values.password)
      // The recovery session is no longer needed; return the user to a clean
      // signed-out state so the "sign in with your new password" step is real.
      await signOut().catch(() => undefined)
      toast.success('notifications.passwordUpdated')
      setDone(true)
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <PageLoader />

  if (done) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#EAF5EB] text-success">
          <CheckCircle2 size={26} />
        </span>
        <h1 className="text-[24px] font-semibold">{t('auth.reset.done')}</h1>
        <Link to={ROUTES.login} className="mt-7 inline-block text-sm font-semibold text-brand hover:underline">
          {t('auth.login.submit')}
        </Link>
      </div>
    )
  }

  if (!passwordRecovery) {
    return (
      <div className="text-center">
        <h1 className="text-[24px] font-semibold">{t('auth.reset.invalidLink')}</h1>
        <Link to={ROUTES.forgotPassword} className="mt-7 inline-block text-sm font-semibold text-brand hover:underline">
          {t('auth.forgot.submit')}
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-tight">{t('auth.reset.title')}</h1>
      <p className="mt-1.5 text-sm text-muted">{t('auth.reset.subtitle')}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
        <Field label={t('auth.reset.password')} htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label={t('auth.reset.confirmPassword')} htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <Input id="confirmPassword" type="password" autoComplete="new-password" {...register('confirmPassword')} />
        </Field>
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {t('auth.reset.submit')}
        </Button>
      </form>
    </div>
  )
}
