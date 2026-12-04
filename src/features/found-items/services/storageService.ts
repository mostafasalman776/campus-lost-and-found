import { isDemo, SUPABASE_ANON_KEY, SUPABASE_URL, STORAGE_BUCKETS, supabase } from '@/lib/supabase/client'
import { AppError, toAppError } from '@/services/errors'
import { fileExtension, optimizeImage } from '@/utils/image'

/**
 * Uses the Storage REST endpoint via XHR so the progress bar reflects real
 * upload bytes. supabase-js upload() has no progress callback in the browser.
 */
function uploadWithProgress(bucket: string, path: string, file: File, token: string, onProgress?: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100)
        resolve()
      } else {
        reject(new AppError('errors.unexpected', { detail: xhr.responseText }))
      }
    }
    xhr.onerror = () => reject(new AppError('errors.network'))
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY)
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.send(file)
  })
}

export const storageService = {
  async uploadFoundItemImage(userId: string, file: File, onProgress?: (percent: number) => void) {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) throw new AppError('auth.errors.emailNotConfirmed')

    const optimized = await optimizeImage(file)
    if (isDemo) return URL.createObjectURL(optimized)
    const path = `${userId}/${Date.now()}-${crypto.randomUUID()}.${fileExtension(optimized)}`
    await uploadWithProgress(STORAGE_BUCKETS.foundItems, path, optimized, token, onProgress)
    return supabase.storage.from(STORAGE_BUCKETS.foundItems).getPublicUrl(path).data.publicUrl
  },

  async removeFoundItemImage(imageUrl: string | null) {
    if (!imageUrl) return
    const marker = `/object/public/${STORAGE_BUCKETS.foundItems}/`
    const path = imageUrl.split(marker)[1]
    if (!path) return
    const { error } = await supabase.storage.from(STORAGE_BUCKETS.foundItems).remove([path])
    if (error) throw toAppError(error)
  },
}
