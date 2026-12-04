import { supabase, STORAGE_BUCKETS } from '@/lib/supabase/client'
import { mapProfile } from '@/lib/supabase/mappers'
import type { ProfileRow, ProfileUpdate } from '@/lib/supabase/types'
import { AppError, toAppError } from '@/services/errors'
import type { Language, Profile } from '@/types/models'
import { fileExtension, optimizeImage } from '@/utils/image'

export const profileService = {
  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle<ProfileRow>()
    if (error) throw toAppError(error)
    return data ? mapProfile(data) : null
  },

  async updateProfile(userId: string, patch: ProfileUpdate): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .select('*')
      .single<ProfileRow>()
    if (error) throw toAppError(error)
    return mapProfile(data)
  },

  async updateLanguage(userId: string, language: Language) {
    return profileService.updateProfile(userId, { preferred_language: language })
  },

  async updateNotificationPreferences(userId: string, notifyMessages: boolean, notifyGeneral: boolean) {
    return profileService.updateProfile(userId, {
      notify_messages: notifyMessages,
      notify_general: notifyGeneral,
    })
  },

  async uploadAvatar(userId: string, file: File): Promise<string> {
    const optimized = await optimizeImage(file, 512)
    const extension = fileExtension(optimized)
    const path = `${userId}/avatar-${Date.now()}.${extension}`
    const { error } = await supabase.storage.from(STORAGE_BUCKETS.avatars).upload(path, optimized, {
      contentType: optimized.type,
      upsert: false,
    })
    if (error) throw toAppError(error)
    return supabase.storage.from(STORAGE_BUCKETS.avatars).getPublicUrl(path).data.publicUrl
  },

  async removeAvatar(url: string | null) {
    if (!url) return
    const path = url.split(`/${STORAGE_BUCKETS.avatars}/`)[1]
    if (!path) return
    await supabase.storage.from(STORAGE_BUCKETS.avatars).remove([path])
  },

  async deleteAccount(userId: string) {
    // Storage objects cannot be deleted from SQL; Supabase blocks direct
    // writes to storage.objects. Remove everything in the user's folder via
    // the Storage API first, then let the RPC remove database rows + auth user.
    for (const bucket of [STORAGE_BUCKETS.avatars, STORAGE_BUCKETS.foundItems]) {
      const { data, error } = await supabase.storage.from(bucket).list(userId, { limit: 1000 })
      if (error) throw toAppError(error)
      const paths = (data ?? []).filter((object) => object.name).map((object) => `${userId}/${object.name}`)
      if (!paths.length) continue
      const { error: removeError } = await supabase.storage.from(bucket).remove(paths)
      if (removeError) throw toAppError(removeError)
    }

    const { error } = await supabase.rpc('delete_my_account')
    if (error) throw toAppError(error)
    return true
  },

  assertValidLanguage(language: string): Language {
    if (language === 'ar') return 'ar'
    if (language === 'en') return 'en'
    throw new AppError('errors.unexpected')
  },
}
