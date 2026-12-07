import { RULE_ERRORS } from '@/features/claims/rules'
import { AppError, mapBackendError } from '@/services/errors'
import { ApiError, createRequest } from './request'

/** Local preview with fake data (`npm run demo`). Always false in a production build. */
export const isDemo = import.meta.env.DEV && import.meta.env.MODE === 'demo'

const request = createRequest(
  isDemo
    ? async (path, init) => (await import('./demo')).demoFetch(path, init)
    : (path, init) => fetch(path, init),
)

let onSignedOut = () => {}
/** Called when the server no longer accepts the session (expired, or signed out elsewhere). */
export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler
}

/** Turns a server answer into an error with a translation key. The database raises the claim rule codes. */
export function toApiAppError(message: string, status: number): AppError {
  if (status === 401) {
    onSignedOut()
    return new AppError('errors.forbidden')
  }
  if ((RULE_ERRORS as readonly string[]).includes(message)) return new AppError(`claims.errors.${message}`)
  return mapBackendError(new Error(message))
}

export async function api<T = void>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  try {
    return await request<T>(method, path, body)
  } catch (error) {
    if (error instanceof ApiError) throw toApiAppError(error.message, error.status)
    throw new AppError('errors.network')
  }
}
