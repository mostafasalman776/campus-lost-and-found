import type { Language } from '@/types/models'

export function formatTime(iso: string, language: Language = 'en') {
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : undefined, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatRelative(iso: string, language: Language, yesterdayLabel: string) {
  const date = new Date(iso)
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (sameDay) return formatTime(iso, language)
  if (date.toDateString() === yesterday.toDateString()) return yesterdayLabel
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : undefined, {
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatDateLabel(iso: string, language: Language, todayLabel: string, yesterdayLabel: string) {
  const date = new Date(iso)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return todayLabel
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return yesterdayLabel
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : undefined, {
    dateStyle: 'medium',
  }).format(date)
}
