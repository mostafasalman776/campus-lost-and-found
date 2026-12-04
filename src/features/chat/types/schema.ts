import { z } from 'zod'
import type { Translate } from '@/features/auth/types/schemas'

export const messageSchema = (t: Translate) =>
  z.object({
    content: z.string().trim().min(1, t('errors.validation.invalidMessage')).max(2000, t('errors.validation.maxLength', { count: 2000 })),
  })

export type MessageValues = z.infer<ReturnType<typeof messageSchema>>
