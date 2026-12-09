import { describe, expect, it } from 'vitest'
import { registerSchema } from '../src/features/auth/types/schemas'

const t = (key: string) => key
const account = { fullName: 'Sara Ali', email: 'sara@example.com' }
const submit = (password: string, confirmPassword = password) =>
  registerSchema(t).safeParse({ ...account, password, confirmPassword })

describe('SCRUM-5 registration', () => {
  it('needs a password of at least 8 characters', () => {
    expect(submit('1234567').success).toBe(false)
    expect(submit('12345678').success).toBe(true)
  })

  it('points at the confirm field when the passwords differ', () => {
    expect(submit('12345678', '87654321').error?.issues[0].path).toEqual(['confirmPassword'])
  })
})
