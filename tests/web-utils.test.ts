import { afterEach, describe, expect, it, vi } from 'vitest'
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from '@/features/auth/types/schemas'
import { messageSchema } from '@/features/chat/types/schema'
import { ownerStatusError } from '@/features/claims/rules'
import { removeImage, storageService, uploadImage } from '@/features/found-items/services/storageService'
import { foundItemSchema, localDateString } from '@/features/found-items/types/schema'
import { mapFoundItem } from '@/lib/api/mappers'
import { AppError, mapBackendError, toAppError } from '@/services/errors'
import { cn } from '@/utils/cn'
import { formatDateLabel, formatRelative, formatTime } from '@/utils/format'
import { isAllowedImage, optimizeImage } from '@/utils/image'
import { notifyError } from '@/utils/notify'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

const t = (key: string) => key
const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? [] : result.error!.issues.map((issue) => issue.message)

describe('validation schemas', () => {
  it('checks the account forms', () => {
    expect(loginSchema(t).safeParse({ email: 'a@example.com', password: 'x' }).success).toBe(true)
    expect(messages(loginSchema(t).safeParse({ email: 'nope', password: '' }))).toEqual(['errors.validation.email', 'errors.validation.required'])
    expect(forgotPasswordSchema(t).safeParse({ email: 'nope' }).success).toBe(false)

    const account = { fullName: 'Mona', email: 'a@example.com', password: 'password1', confirmPassword: 'password1' }
    expect(registerSchema(t).safeParse(account).success).toBe(true)
    expect(messages(registerSchema(t).safeParse({ ...account, confirmPassword: 'other' }))).toEqual(['errors.validation.passwordMatch'])
    expect(messages(resetPasswordSchema(t).safeParse({ password: 'password1', confirmPassword: 'other' }))).toEqual(['errors.validation.passwordMatch'])
    expect(messages(resetPasswordSchema(t).safeParse({ password: 'short', confirmPassword: 'short' }))).toEqual(['errors.validation.minPassword'])
  })

  it('checks a chat message', () => {
    expect(messageSchema(t).safeParse({ content: ' hi ' }).success).toBe(true)
    expect(messages(messageSchema(t).safeParse({ content: '   ' }))).toEqual(['errors.validation.invalidMessage'])
  })

  it('checks a post: question on found items only, real dates, nothing in the future', () => {
    const post = { title: 'Keys', category: 'Keys', description: 'Two keys on a ring.', locationFound: 'Gate', dateFound: localDateString() }
    const found = foundItemSchema(t, 'found', false)
    expect(found.safeParse({ ...post, verificationQuestion: 'What colour?', verificationAnswer: 'Red' }).success).toBe(true)
    expect(found.safeParse(post).success).toBe(false)
    expect(foundItemSchema(t, 'found', true).safeParse({ ...post, verificationQuestion: 'What colour?' }).success).toBe(true)
    expect(foundItemSchema(t, 'lost', false).safeParse(post).success).toBe(true)

    const lost = foundItemSchema(t, 'lost', false)
    expect(messages(lost.safeParse({ ...post, dateFound: '2999-01-01' }))).toEqual(['errors.validation.futureDate'])
    expect(messages(lost.safeParse({ ...post, dateFound: '2026-02-30' }))).toContain('errors.validation.invalidDate')
    expect(messages(lost.safeParse({ ...post, dateFound: 'yesterday' }))).toContain('errors.validation.invalidDate')
  })
})

describe('errors', () => {
  it('keeps an AppError and wraps everything else', () => {
    const known = new AppError('errors.duplicate')
    expect(toAppError(known)).toBe(known)
    expect(mapBackendError(known)).toBe(known)
    expect(toAppError(new Error('boom'))).toMatchObject({ i18nKey: 'errors.unexpected', values: { detail: 'boom' } })
    expect(toAppError('text', 'errors.network')).toMatchObject({ i18nKey: 'errors.network' })
    expect(mapBackendError(new Error('Invalid login credentials')).i18nKey).toBe('auth.errors.invalidCredentials')
    expect(mapBackendError(new Error('duplicate key value')).i18nKey).toBe('errors.duplicate')
    expect(mapBackendError(new Error('something else')).values).toEqual({ detail: 'something else' })
    expect(mapBackendError(null).i18nKey).toBe('errors.unexpected')
  })

  it('shows them as a toast', () => {
    const toast = { error: vi.fn() }
    notifyError(toast, new AppError('errors.network'))
    expect(toast.error).toHaveBeenCalledWith('errors.network', undefined)
  })
})

describe('small helpers', () => {
  it('joins class names', () => {
    expect(cn('a', false, null, undefined, 'b')).toBe('a b')
  })

  it('labels today, yesterday and older dates', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 15, 0))
    const today = new Date(2026, 11, 7, 9, 30).toISOString()
    const yesterday = new Date(2026, 11, 6, 9, 30).toISOString()
    const older = new Date(2026, 10, 1).toISOString()

    expect(formatRelative(today, 'en', 'Yesterday')).toBe(formatTime(today))
    expect(formatRelative(yesterday, 'ar', 'Yesterday')).toBe('Yesterday')
    expect(formatRelative(older, 'ar', 'Yesterday')).toMatch(/\S/)
    expect(formatRelative(older, 'en', 'Yesterday')).toContain('1')
    expect(formatDateLabel(today, 'en', 'Today', 'Yesterday')).toBe('Today')
    expect(formatDateLabel(yesterday, 'en', 'Today', 'Yesterday')).toBe('Yesterday')
    expect(formatDateLabel(older, 'en', 'Today', 'Yesterday')).toContain('2026')
    expect(formatDateLabel(older, 'ar', 'Today', 'Yesterday')).toMatch(/\S/)
  })

  it('fills in what an older row may lack, and allows an owner to delete a found item', () => {
    expect(mapFoundItem({} as never)).toMatchObject({ kind: 'found', verificationQuestion: null })
    expect(ownerStatusError({ kind: 'found', status: 'Active', user_id: 'u' }, 'Deleted')).toBeNull()
  })
})

describe('photo resizing', () => {
  const photo = (size: number) => new File([new Uint8Array(size)], 'p.jpg', { type: 'image/jpeg' })
  const browser = (width: number, height: number, blob: Blob | null, hasContext = true) => {
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => (hasContext ? { drawImage: vi.fn() } : null),
      toBlob: (done: (value: Blob | null) => void) => done(blob),
    }
    vi.stubGlobal('createImageBitmap', async () => ({ width, height, close: vi.fn() }))
    vi.stubGlobal('document', { createElement: () => canvas })
    return canvas
  }

  it('allows only the three image types', () => {
    expect(isAllowedImage(photo(1))).toBe(true)
    expect(isAllowedImage(new File([], 'a.svg', { type: 'image/svg+xml' }))).toBe(false)
  })

  it('shrinks a large photo', async () => {
    const canvas = browser(3200, 1600, new Blob(['small']))
    const result = await optimizeImage(photo(2_000_000))
    expect([canvas.width, canvas.height]).toEqual([1600, 800])
    expect(result.size).toBe(5)
  })

  it('keeps the original when there is nothing to gain or the browser cannot help', async () => {
    const small = photo(10)
    browser(100, 100, null)
    expect(await optimizeImage(small)).toBe(small)

    const big = photo(2_000_000)
    browser(3000, 3000, null)
    expect(await optimizeImage(big)).toBe(big)
    browser(3000, 3000, null, false)
    expect(await optimizeImage(big)).toBe(big)
    vi.stubGlobal('createImageBitmap', async () => {
      throw new Error('cannot decode')
    })
    expect(await optimizeImage(big)).toBe(big)
  })
})

describe('uploading', () => {
  type Outcome = { status: number; response: unknown } | 'offline'

  function fakeXhr(outcome: Outcome) {
    const sent: string[] = []
    vi.stubGlobal(
      'XMLHttpRequest',
      class {
        upload: { onprogress?: (event: object) => void } = {}
        status = 0
        statusText = 'Bad Gateway'
        response: unknown = null
        responseType = ''
        onload = () => {}
        onerror = () => {}
        open(method: string, url: string) {
          sent.push(`${method} ${url}`)
        }
        setRequestHeader() {}
        send() {
          this.upload.onprogress?.({ lengthComputable: false })
          this.upload.onprogress?.({ lengthComputable: true, loaded: 10, total: 10 })
          if (outcome === 'offline') return this.onerror()
          Object.assign(this, outcome)
          this.onload()
        }
      },
    )
    return sent
  }
  const file = new File(['x'], 'p.png', { type: 'image/png' })

  it('reports progress and returns the image URL', async () => {
    const sent = fakeXhr({ status: 200, response: { url: '/uploads/found-items/u/f.png' } })
    const progress: number[] = []
    expect(await storageService.uploadFoundItemImage(file, (value) => progress.push(value))).toBe('/uploads/found-items/u/f.png')
    expect(progress).toEqual([99, 100])
    expect(sent).toEqual(['POST /api/uploads/found-items'])
    expect(await uploadImage('avatars', file)).toBe('/uploads/found-items/u/f.png')
  })

  it('explains failures', async () => {
    fakeXhr({ status: 429, response: { message: 'rate limit' } })
    await expect(uploadImage('avatars', file)).rejects.toMatchObject({ i18nKey: 'errors.rateLimited' })
    fakeXhr({ status: 502, response: null })
    await expect(uploadImage('avatars', file)).rejects.toMatchObject({ i18nKey: 'errors.unexpected' })
    fakeXhr('offline')
    await expect(uploadImage('avatars', file)).rejects.toMatchObject({ i18nKey: 'errors.network' })
  })

  it('only deletes its own uploads', async () => {
    const fetch = vi.fn(async () => new Response('{}'))
    vi.stubGlobal('fetch', fetch)
    await removeImage(null)
    await removeImage('https://elsewhere.example/a.png')
    expect(fetch).not.toHaveBeenCalled()
    await removeImage('/uploads/avatars/u/f.png')
    expect(fetch).toHaveBeenCalledWith('/api/uploads', expect.objectContaining({ method: 'DELETE' }))
  })

  it('stays in the browser in demo mode', async () => {
    vi.stubEnv('MODE', 'demo')
    vi.resetModules()
    const storage = await import('@/features/found-items/services/storageService')
    const client = await import('@/lib/api/client')
    expect(client.isDemo).toBe(true)
    expect(await storage.uploadImage('avatars', file)).toMatch(/^blob:/)
    expect(await client.api('GET', '/api/unread')).toHaveProperty('count')
    vi.resetModules()
  })
})
