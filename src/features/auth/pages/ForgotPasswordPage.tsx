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
import { forgotPasswordSchema, type ForgotPasswordValues } from '../types/schemas'

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const { sendPasswordReset } = useAuth()
  const toast = useToast()
  const [submitting, setSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema((key, values) => (values ? t(key, values) : t(key)))),
    defaultValues: { email: '' },
  })

  const onSubmit = async (values: ForgotPasswordValues) => {
    setSubmitting(true)
    try {
      await sendPasswordReset(values.email)
      setSentTo(values.email)
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setSubmitting(false)
    }
  }

  if (sentTo) {
    return (
      <div className="text-center">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#FDECEC] text-brand">
          <MailCheck size={26} />
        </span>
        <h1 className="text-[24px] font-semibold">{t('auth.forgot.sent')}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{t('auth.forgot.sentBody', { email: sentTo })}</p>
        <Link to={ROUTES.login} className="mt-7 inline-block text-sm font-semibold text-brand hover:underline">
          {t('auth.forgot.backToLogin')}
        </Link>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-tight">{t('auth.forgot.title')}</h1>
      <p className="mt-1.5 text-sm text-muted">{t('auth.forgot.subtitle')}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
        <Field label={t('auth.login.email')} htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="name@university.edu" {...register('email')} />
        </Field>
        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {t('auth.forgot.submit')}
        </Button>
      </form>

      <p className="mt-7 text-center text-sm">
        <Link to={ROUTES.login} className="font-semibold text-brand hover:underline">
          {t('auth.forgot.backToLogin')}
        </Link>
      </p>
    </div>
  )
}
