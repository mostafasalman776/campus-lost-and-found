import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en/translation.json'
import ar from './locales/ar/translation.json'
import type { Language } from '@/types/models'

const STORAGE_KEY = 'clf-language'

export function getStoredLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'en' || stored === 'ar') return stored
  return navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en'
}

export function applyDocumentLanguage(language: Language) {
  document.documentElement.lang = language
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
}

export function persistLanguage(language: Language) {
  localStorage.setItem(STORAGE_KEY, language)
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: getStoredLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
})

applyDocumentLanguage(getStoredLanguage())

export default i18n
