import { Languages } from 'lucide-react'
import { useLanguage } from '@/contexts/LanguageContext'

export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage()
  const next = language === 'en' ? 'ar' : 'en'

  return (
    <button
      type="button"
      onClick={() => void setLanguage(next)}
      className="flex h-10 items-center gap-2 rounded-[10px] border border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:border-[#d5d5d5] hover:bg-canvas"
      aria-label={language === 'en' ? 'العربية' : 'English'}
      title={language === 'en' ? 'العربية' : 'English'}
    >
      <Languages size={17} className="text-brand" />
      <span>{language === 'en' ? 'EN' : 'ع'}</span>
    </button>
  )
}
