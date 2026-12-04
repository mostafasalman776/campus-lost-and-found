import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react'

type ToastKind = 'success' | 'error' | 'info'
type Toast = { id: number; kind: ToastKind; key: string; values?: Record<string, string | number> }

export type ToastContextValue = {
  success: (key: string, values?: Record<string, string | number>) => void
  error: (key: string, values?: Record<string, string | number>) => void
  info: (key: string, values?: Record<string, string | number>) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const { t } = useTranslation()

  const push = useCallback((kind: ToastKind, key: string, values?: Record<string, string | number>) => {
    const id = Date.now() + Math.random()
    setToasts((current) => [...current, { id, kind, key, values }])
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4800)
  }, [])

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (key, values) => push('success', key, values),
      error: (key, values) => push('error', key, values),
      info: (key, values) => push('info', key, values),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const Icon = toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? CircleAlert : Info
          return (
            <div
              key={toast.id}
              className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-lg"
              role={toast.kind === 'error' ? 'alert' : 'status'}
            >
              <Icon
                size={19}
                className={`mt-0.5 shrink-0 ${
                  toast.kind === 'success' ? 'text-success' : toast.kind === 'error' ? 'text-danger' : 'text-brand'
                }`}
              />
              <p className="flex-1 text-sm leading-5 text-ink">
                {toast.values ? t(toast.key, toast.values) : t(toast.key)}
              </p>
              <button
                type="button"
                onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
                className="rounded-md p-1 text-muted transition-colors hover:bg-canvas hover:text-ink"
                aria-label={t('common.close')}
              >
                <X size={16} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
