import { useCallback, useState } from 'react'
import { authService } from '@/features/auth/services/authService'
import { profileService } from '@/features/settings/services/profileService'
import { useAuth } from '@/contexts/AuthContext'
import { AppError, toAppError } from '@/services/errors'
import type { Profile } from '@/types/models'

export function useProfile() {
  const { user, profile, setProfile, signOut } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<AppError | null>(null)

  const run = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | null> => {
      setSaving(true)
      setError(null)
      try {
        return await action()
      } catch (cause) {
        setError(toAppError(cause))
        return null
      } finally {
        setSaving(false)
      }
    },
    [],
  )

  const updateProfile = useCallback(
    (patch: Parameters<typeof profileService.updateProfile>[1]) =>
      run(async () => {
        if (!user) return null
        const next = await profileService.updateProfile(user.id, patch)
        setProfile(next)
        return next
      }),
    [run, setProfile, user],
  )

  const updateAvatar = useCallback(
    (file: File) =>
      run(async () => {
        if (!user) return null
        const previous = profile?.avatarUrl ?? null
        const url = await profileService.uploadAvatar(user.id, file)
        const next = await profileService.updateProfile(user.id, { avatar_url: url })
        if (previous && previous !== url) await profileService.removeAvatar(previous)
        setProfile(next)
        return next
      }),
    [profile?.avatarUrl, run, setProfile, user],
  )

  const updateNotifications = useCallback(
    (notifyMessages: boolean, notifyGeneral: boolean) =>
      run(async () => {
        if (!user) return null
        const next = await profileService.updateNotificationPreferences(user.id, notifyMessages, notifyGeneral)
        setProfile(next as Profile)
        return next as Profile
      }),
    [run, setProfile, user],
  )

  const changePassword = useCallback(
    (password: string) => run(() => authService.updatePassword(password)),
    [run],
  )

  const deleteAccount = useCallback(
    () =>
      run(async () => {
        if (!user) throw new AppError('errors.unexpected')
        return profileService.deleteAccount(user.id)
      }),
    [run, user],
  )

  const logout = useCallback(() => run(() => signOut()), [run, signOut])

  return {
    profile,
    saving,
    error,
    setError,
    updateProfile,
    updateAvatar,
    updateNotifications,
    changePassword,
    deleteAccount,
    logout,
  }
}
