import { z } from 'zod'
import type { Translate } from '@/features/auth/types/schemas'
import { ITEM_CATEGORIES, type ItemKind } from '@/types/models'

export const localDateString = () => {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const isValidCalendarDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export const foundItemSchema = (t: Translate, kind: ItemKind, hasSavedQuestion: boolean) => {
  const answer = z.string().trim().max(200, t('errors.validation.maxLength', { count: 200 }))
  const question = answer.min(5, t('errors.validation.minLength', { count: 5 }))
  return z.object({
    // Lost reports have no verification question.
    verificationQuestion: kind === 'found' ? question : z.string().optional(),
    verificationAnswer: kind === 'found' && !hasSavedQuestion ? answer.min(1, t('errors.validation.required')) : answer.optional(),
    title: z
      .string()
      .trim()
      .min(2, t('errors.validation.minLength', { count: 2 }))
      .max(120, t('errors.validation.maxLength', { count: 120 })),
    category: z.enum(ITEM_CATEGORIES as [string, ...string[]], { error: t('errors.validation.required') }),
    description: z
      .string()
      .trim()
      .min(10, t('errors.validation.minLength', { count: 10 }))
      .max(2000, t('errors.validation.maxLength', { count: 2000 })),
    additionalDetails: z.string().trim().max(1000, t('errors.validation.maxLength', { count: 1000 })).optional(),
    locationFound: z
      .string()
      .trim()
      .min(2, t('errors.validation.minLength', { count: 2 }))
      .max(120, t('errors.validation.maxLength', { count: 120 })),
    dateFound: z
      .string()
      .min(1, t('errors.validation.required'))
      .refine(isValidCalendarDate, { message: t('errors.validation.invalidDate') })
      // Compare local calendar dates so "today" is valid in every timezone.
      .refine((value) => value <= localDateString(), {
        message: t('errors.validation.futureDate'),
      }),
  })
}

export type FoundItemFormValues = z.infer<ReturnType<typeof foundItemSchema>>
