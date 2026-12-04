import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { ROUTES } from '@/routes/paths'
import { notifyError } from '@/utils/notify'
import { registerSchema, type RegisterValues } from '../types/schemas'

export default function RegisterPage() {
  const { t } = useTranslation()
  const { signUp } = useAuth()
  const toast = useToast()
  const [submitting, setSubmitting] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema((key, values) => (values ? t(key, values) : t(key)))),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  })

  const onSubmit = async (values: RegisterValues) => {
    setSubmitting(true)
    try {
      await signUp(values.fullName, values.email, values.password)
      toast.success('notifications.registerSuccess')
      setRegisteredEmail(values.email)
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setSubmitting(false)
    }
  }

  if (registeredEmail) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#FDECEC] text-brand">
          <MailCheck size={26} />
        </span>
        <h1 className="text-[24px] font-semibold">{t('auth.register.checkEmail')}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{t('auth.register.checkEmailBody', { email: registeredEmail })}</p>
        <Link to={ROUTES.login} className="mt-7 inline-block text-sm font-semibold text-brand hover:underline">
          {t('auth.login.submit')}
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-tight">{t('auth.register.title')}</h1>
      <p className="mt-1.5 text-sm text-muted">{t('auth.register.subtitle')}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        <Field label={t('auth.register.fullName')} htmlFor="fullName" error={errors.fullName?.message}>
          <Input id="fullName" autoComplete="name" placeholder="Jane Student" {...register('fullName')} />
        </Field>
        <Field label={t('auth.register.email')} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="name@university.edu" {...register('email')} />
        </Field>
        <Field label={t('auth.register.password')} htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="new-password" placeholder="••••••••" {...register('password')} />
        </Field>
        <Field label={t('auth.register.confirmPassword')} htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <Input id="confirmPassword" type="password" autoComplete="new-password" placeholder="••••••••" {...register('confirmPassword')} />
        </Field>

        <p className="rounded-[10px] bg-canvas px-3.5 py-3 text-xs leading-5 text-muted">{t('auth.register.note')}</p>

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {t('auth.register.submit')}
        </Button>
      </form>

      <p className="mt-7 text-center text-sm text-muted">
        {t('auth.register.hasAccount')}{' '}
        <Link to={ROUTES.login} className="font-semibold text-brand hover:underline">
          {t('auth.register.loginLink')}
        </Link>
      </p>
    </div>
  )
}
