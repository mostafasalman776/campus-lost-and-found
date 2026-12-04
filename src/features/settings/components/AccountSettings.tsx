import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Camera } from 'lucide-react'
import { Avatar } from '@/components/common/Avatar'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { useToast } from '@/contexts/ToastContext'
import { resetPasswordSchema, type ResetPasswordValues } from '@/features/auth/types/schemas'
import { notifyError } from '@/utils/notify'
import { ALLOWED_IMAGE_TYPES, isAllowedImage, MAX_IMAGE_BYTES } from '@/utils/image'
import type { Profile } from '@/types/models'
import type { useProfile } from '../hooks/useProfile'

type Actions = Pick<ReturnType<typeof useProfile>, 'updateProfile' | 'updateAvatar' | 'changePassword' | 'saving'>

export function AccountSettings({ profile, actions }: { profile: Profile; actions: Actions }) {
  const { t } = useTranslation()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  const {
    register: registerName,
    handleSubmit: submitName,
    reset: resetName,
    formState: { errors: nameErrors },
  } = useForm<{ fullName: string }>({
    resolver: zodResolver(
      z.object({
        fullName: z
          .string()
          .trim()
          .min(2, t('errors.validation.minLength', { count: 2 }))
          .max(120, t('errors.validation.maxLength', { count: 120 })),
      }),
    ),
    defaultValues: { fullName: profile.fullName },
  })

  const {
    register: registerPassword,
    handleSubmit: submitPassword,
    reset: resetPassword,
    formState: { errors: passwordErrors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema((key, values) => (values ? t(key, values) : t(key)))),
    defaultValues: { password: '', confirmPassword: '' },
  })

  useEffect(() => resetName({ fullName: profile.fullName }), [profile.fullName, resetName])

  const onAvatarChange = async (file?: File) => {
    if (!file) return
    if (!isAllowedImage(file) || file.size > MAX_IMAGE_BYTES) {
      toast.error(file.size > MAX_IMAGE_BYTES ? 'itemForm.imageErrors.size' : 'itemForm.imageErrors.type')
      return
    }
    setUploading(true)
    try {
      const result = await actions.updateAvatar(file)
      if (result) toast.success('notifications.avatarUpdated')
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setUploading(false)
    }
  }

  const onSaveName = submitName(async (values) => {
    const result = await actions.updateProfile({ full_name: values.fullName.trim() })
    if (result) toast.success('notifications.profileUpdated')
  })

  const onSavePassword = submitPassword(async (values) => {
    setChangingPassword(true)
    try {
      const result = await actions.changePassword(values.password)
      if (result !== null) {
        toast.success('notifications.passwordUpdated')
        resetPassword({ password: '', confirmPassword: '' })
      }
    } catch (error) {
      notifyError(toast, error)
    } finally {
      setChangingPassword(false)
    }
  })

  return (
    <section className="surface-card p-5 sm:p-6">
      <h2 className="text-base font-semibold">{t('settings.account.title')}</h2>
      <p className="mt-1 text-sm text-muted">{t('settings.account.subtitle')}</p>

      <div className="mt-6 flex items-center gap-4">
        <Avatar src={profile.avatarUrl} name={profile.fullName} size="xl" />
        <div>
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            accept={ALLOWED_IMAGE_TYPES.join(',')}
            onChange={(event) => void onAvatarChange(event.target.files?.[0])}
          />
          <Button type="button" variant="outline" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>
            <Camera size={15} /> {t('settings.account.changeAvatar')}
          </Button>
          <p className="mt-2 text-xs text-muted">{t('itemForm.imageHint')}</p>
        </div>
      </div>

      <form onSubmit={onSaveName} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
        <Field label={t('settings.account.fullName')} htmlFor="settings-name" error={nameErrors.fullName?.message}>
          <Input id="settings-name" {...registerName('fullName')} />
        </Field>
        <Field label={t('settings.account.email')} htmlFor="settings-email" hint={t('settings.account.readOnly')}>
          <Input id="settings-email" value={profile.universityEmail ?? ''} readOnly className="cursor-default bg-canvas text-muted" />
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit" loading={actions.saving}>{t('common.save')}</Button>
        </div>
      </form>

      <form onSubmit={onSavePassword} className="mt-6 space-y-4 border-t border-line pt-6" noValidate>
        <p className="text-sm font-medium">{t('settings.account.changePassword')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('settings.account.newPassword')} htmlFor="new-password" error={passwordErrors.password?.message}>
            <Input id="new-password" type="password" autoComplete="new-password" {...registerPassword('password')} />
          </Field>
          <Field label={t('settings.account.confirmNewPassword')} htmlFor="confirm-new-password" error={passwordErrors.confirmPassword?.message}>
            <Input id="confirm-new-password" type="password" autoComplete="new-password" {...registerPassword('confirmPassword')} />
          </Field>
        </div>
        <p className="text-xs text-muted">{t('settings.account.passwordHint')}</p>
        <Button type="submit" variant="outline" loading={changingPassword}>
          {t('settings.account.changePassword')}
        </Button>
      </form>
    </section>
  )
}
