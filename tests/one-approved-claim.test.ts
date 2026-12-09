import { describe, expect, it } from 'vitest'
import { reviewError } from '../src/features/claims/rules'

const rejected = { claimant_id: 'omar', status: 'Rejected' } as const
const approved = { claimant_id: 'ali', status: 'Approved' } as const
const waiting = { claimant_id: 'sara', status: 'Pending' } as const

describe('SCRUM-22 one approved claim per item', () => {
  it('lets the admin approve a claim after another one was rejected', () => {
    expect(reviewError(true, waiting, [rejected, waiting], true)).toBeNull()
  })

  it('refuses a second approval', () => {
    expect(reviewError(true, waiting, [approved, waiting], true)).toBe('claim_taken')
  })
})
