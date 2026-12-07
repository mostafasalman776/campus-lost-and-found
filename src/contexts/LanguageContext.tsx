import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import i18n, { applyDocumentLanguage, getStoredLanguage, persistLanguage } from '@/i18n/config'
import { profileService } from '@/features/settings/services/profileService'
import type { Language } from '@/types/models'

type LanguageContextValue = {
  language: Language
  setLanguage: (language: Language, persistToProfile?: boolean) => Promise<void>
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getStoredLanguage)

  const setLanguage = useCallback(async (next: Language, persistToProfile = true) => {
    void i18n.changeLanguage(next)
    applyDocumentLanguage(next)
    persistLanguage(next)
    setLanguageState(next)

    if (persistToProfile) {
      try {
        await profileService.updateLanguage(next)
      } catch {
        // The local preference is already applied; being signed out or offline
        // should not interrupt the user.
      }
    }
  }, [])

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider')
  return context
}
