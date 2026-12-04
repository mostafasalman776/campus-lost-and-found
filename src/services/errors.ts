/** Errors carry an i18n key so every layer can show translated messages. */
export class AppError extends Error {
  readonly i18nKey: string
  readonly values?: Record<string, string | number>

  constructor(i18nKey: string, values?: Record<string, string | number>) {
    super(i18nKey)
    this.name = 'AppError'
    this.i18nKey = i18nKey
    this.values = values
  }
}

export function toAppError(error: unknown, fallback = 'errors.unexpected'): AppError {
  if (error instanceof AppError) return error
  if (error instanceof Error && error.message) {
    return new AppError(fallback, { detail: error.message })
  }
  return new AppError(fallback)
}

/** Maps Supabase Auth/PostgREST messages to stable translation keys. */
export function mapBackendError(error: unknown): AppError {
  if (error instanceof AppError) return error
  const message = error instanceof Error ? error.message.toLowerCase() : ''
  const patterns: Array<[string, string]> = [
    ['invalid login credentials', 'auth.errors.invalidCredentials'],
    ['email not confirmed', 'auth.errors.emailNotConfirmed'],
    ['user already registered', 'auth.errors.emailExists'],
    ['unable to validate email address', 'auth.errors.invalidEmail'],
    ['password should be at least', 'auth.errors.weakPassword'],
    ['new password should be different', 'auth.errors.samePassword'],
    ['ratelimit', 'errors.rateLimited'],
    ['rate limit', 'errors.rateLimited'],
    ['too many requests', 'errors.rateLimited'],
    ['failed to fetch', 'errors.network'],
    ['network', 'errors.network'],
    ['duplicate key value', 'errors.duplicate'],
    ['row-level security', 'errors.forbidden'],
  ]
  for (const [pattern, key] of patterns) {
    if (message.includes(pattern)) return new AppError(key)
  }
  return error instanceof Error
    ? new AppError('errors.unexpected', { detail: error.message })
    : new AppError('errors.unexpected')
}
