import { describe, expect, it } from 'vitest'
import { foundItemSchema } from '../src/features/found-items/types/schema'

const t = (key: string) => key
const post = {
  title: 'Black wallet',
  category: 'Wallets & Money',
  description: 'Found near the library entrance',
  locationFound: 'Library',
  dateFound: '2026-12-01',
  verificationQuestion: 'Color?',
  verificationAnswer: 'red',
}
const accepts = (change: object) =>
  foundItemSchema(t, 'found', false).safeParse({ ...post, ...change }).success

describe('SCRUM-17 verification question', () => {
  it('needs a question of at least 5 characters', () => {
    expect(accepts({ verificationQuestion: 'ID?' })).toBe(false)
    expect(accepts({ verificationQuestion: 'Color' })).toBe(true)
  })

  it('refuses an answer made of spaces only', () => {
    expect(accepts({ verificationAnswer: '   ' })).toBe(false)
  })
})
