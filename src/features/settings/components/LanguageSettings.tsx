import { useTranslation } from 'react-i18next'
import { Check, Languages } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'
import { useToast } from '@/contexts/ToastContext'
import type { Language } from '@/types/models'
import { cn } from '@/utils/cn'

export function LanguageSettings() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLanguage()
  const toast = useToast()

  const options: Array<{ value: Language; label: string; native: string }> = [
    { value: 'en', label: t('settings.language.english'), native: t('settings.language.englishNative') },
    { value: 'ar', label: t('settings.language.arabic'), native: t('settings.language.arabicNative') },
  ]

  const select = async (next: Language) => {
    if (next === language) return
    await setLanguage(next)
    toast.success('notifications.languageUpdated')
  }

  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Languages size={18} className="text-brand" />
        <h2 className="text-base font-semibold">{t('settings.language.title')}</h2>
      </div>
      <p className="mt-1 text-sm text-muted">{t('settings.language.subtitle')}</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => void select(option.value)}
            className={cn(
              'flex items-center justify-between rounded-xl border px-4 py-3 text-start transition-colors',
              language === option.value ? 'border-brand bg-[#FFF7F7]' : 'border-line hover:bg-canvas',
            )}
          >
            <span>
              <span className="block text-sm font-medium">{option.native}</span>
              <span className="block text-xs text-muted">{option.label}</span>
            </span>
            {language === option.value && <Check size={18} className="text-brand" />}
          </button>
        ))}
      </div>
    </section>
  )
}
