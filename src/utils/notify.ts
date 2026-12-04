import type { ToastContextValue } from '@/contexts/ToastContext'
import { toAppError } from '@/services/errors'

export function notifyError(toast: Pick<ToastContextValue, 'error'>, error: unknown) {
  const appError = toAppError(error)
  toast.error(appError.i18nKey, appError.values)
}
