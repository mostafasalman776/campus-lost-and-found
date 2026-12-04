import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { ROUTES } from '@/routes/paths'
import { notifyError } from '@/utils/notify'
import { loginSchema, type LoginValues } from '../types/schemas'

export default function LoginPage() {
  const { t } = useTranslation()
  const { signIn } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [submitting, setSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema((key, values) => (values ? t(key, values) : t(key)))),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: LoginValues) => {
    setSubmitting(true)
    try {
      await signIn(values.email, values.password)
      toast.success('notifications.loginSuccess')
      const from = (location.state as { from?: string } | null)?.from ?? ROUTES.home
      navigate(from, { replace: true })
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-tight">{t('auth.login.title')}</h1>
      <p className="mt-1.5 text-sm text-muted">{t('auth.login.subtitle')}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
        <Field label={t('auth.login.email')} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="name@university.edu" {...register('email')} />
        </Field>
        <Field label={t('auth.login.password')} htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" {...register('password')} />
        </Field>

        <div className="text-end">
          <Link to={ROUTES.forgotPassword} className="text-sm font-medium text-brand hover:underline">
            {t('auth.login.forgotLink')}
          </Link>
        </div>

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {t('auth.login.submit')}
        </Button>
      </form>

      <p className="mt-7 text-center text-sm text-muted">
        {t('auth.login.noAccount')}{' '}
        <Link to={ROUTES.register} className="font-semibold text-brand hover:underline">
          {t('auth.login.registerLink')}
        </Link>
      </p>
    </div>
  )
}
