import { z } from 'zod'

export type Translate = (key: string, values?: Record<string, string | number>) => string

export const loginSchema = (t: Translate) =>
  z.object({
    email: z.email(t('errors.validation.email')),
    password: z.string().min(1, t('errors.validation.required')),
  })

export const registerSchema = (t: Translate) =>
  z
    .object({
      fullName: z.string().trim().min(2, t('errors.validation.minLength', { count: 2 })),
      email: z.email(t('errors.validation.email')),
      password: z.string().min(8, t('errors.validation.minPassword')),
      confirmPassword: z.string().min(1, t('errors.validation.required')),
    })
    .refine((data) => data.password === data.confirmPassword, {
      path: ['confirmPassword'],
      message: t('errors.validation.passwordMatch'),
    })

export const forgotPasswordSchema = (t: Translate) =>
  z.object({ email: z.email(t('errors.validation.email')) })

export const resetPasswordSchema = (t: Translate) =>
  z
    .object({
      password: z.string().min(8, t('errors.validation.minPassword')),
      confirmPassword: z.string().min(1, t('errors.validation.required')),
    })
    .refine((data) => data.password === data.confirmPassword, {
      path: ['confirmPassword'],
      message: t('errors.validation.passwordMatch'),
    })

export type LoginValues = z.infer<ReturnType<typeof loginSchema>>
export type RegisterValues = z.infer<ReturnType<typeof registerSchema>>
export type ForgotPasswordValues = z.infer<ReturnType<typeof forgotPasswordSchema>>
export type ResetPasswordValues = z.infer<ReturnType<typeof resetPasswordSchema>>
