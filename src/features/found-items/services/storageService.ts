import { api, isDemo, toApiAppError } from '@/lib/api/client'
import { AppError } from '@/services/errors'
import { optimizeImage } from '@/utils/image'

export type Bucket = 'found-items' | 'avatars'

/** XHR instead of fetch so the progress bar reflects real upload bytes. Returns the image URL. */
export function uploadImage(bucket: Bucket, file: File, onProgress?: (percent: number) => void) {
  if (isDemo) return Promise.resolve(URL.createObjectURL(file))
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)))
    }
    xhr.responseType = 'json'
    xhr.onload = () => {
      if (xhr.status === 200) {
        onProgress?.(100)
        resolve((xhr.response as { url: string }).url)
      } else {
        reject(toApiAppError((xhr.response as { message?: string } | null)?.message ?? xhr.statusText, xhr.status))
      }
    }
    xhr.onerror = () => reject(new AppError('errors.network'))
    xhr.open('POST', `/api/uploads/${bucket}`)
    xhr.setRequestHeader('Content-Type', file.type)
    xhr.send(file)
  })
}

/** Deletes one of your own uploads; other links (old or external) are left alone. */
export async function removeImage(url: string | null) {
  if (!url?.startsWith('/uploads/')) return
  await api('DELETE', '/api/uploads', { url })
}

export const storageService = {
  async uploadFoundItemImage(file: File, onProgress?: (percent: number) => void) {
    return uploadImage('found-items', await optimizeImage(file), onProgress)
  },

  removeFoundItemImage: removeImage,
}
