import { removeImage, uploadImage } from '@/features/found-items/services/storageService'
import { api } from '@/lib/api/client'
import { mapProfile } from '@/lib/api/mappers'
import type { ProfileRow, ProfileUpdate } from '@/lib/api/types'
import { AppError } from '@/services/errors'
import type { Language, Profile } from '@/types/models'
import { optimizeImage } from '@/utils/image'

export const profileService = {
  async getProfile(): Promise<Profile | null> {
    const row = await api<ProfileRow | null>('GET', '/api/profile')
    return row ? mapProfile(row) : null
  },

  async updateProfile(patch: ProfileUpdate): Promise<Profile> {
    return mapProfile(await api<ProfileRow>('PATCH', '/api/profile', patch))
  },

  async updateLanguage(language: Language) {
    return profileService.updateProfile({ preferred_language: language })
  },

  async updateNotificationPreferences(notifyMessages: boolean, notifyGeneral: boolean) {
    return profileService.updateProfile({ notify_messages: notifyMessages, notify_general: notifyGeneral })
  },

  async uploadAvatar(file: File): Promise<string> {
    return uploadImage('avatars', await optimizeImage(file, 512))
  },

  async removeAvatar(url: string | null) {
    // A leftover file must not fail an avatar change that already succeeded.
    await removeImage(url).catch(() => undefined)
  },

  /** The server removes the database rows and the uploaded files. */
  async deleteAccount() {
    await api('DELETE', '/api/account')
    return true
  },

  assertValidLanguage(language: string): Language {
    if (language === 'ar') return 'ar'
    if (language === 'en') return 'en'
    throw new AppError('errors.unexpected')
  },
}
