import { describe, expect, it } from 'vitest'
import { claimError, ownerStatusError, postError, returnError, reviewError } from '../src/features/claims/rules'

const found = { kind: 'found', status: 'Active', user_id: 'finder' } as const
const lost = { kind: 'lost', status: 'Active', user_id: 'owner' } as const
const pending = { claimant_id: 'omar', status: 'Pending' } as const
const approved = { claimant_id: 'omar', status: 'Approved' } as const
const rejected = { claimant_id: 'omar', status: 'Rejected' } as const

describe('posting', () => {
  it('requires a verification question and answer on a found item', () => {
    expect(postError('found', '', 'Panda')).toBe('question_required')
    expect(postError('found', 'What sticker?', '  ')).toBe('question_required')
    expect(postError('found', 'What sticker?', 'Panda')).toBeNull()
  })
  it('does not ask a lost report for a question', () => {
    expect(postError('lost', null, null)).toBeNull()
  })
})

describe('claiming', () => {
  it('accepts any non-empty answer from another student', () => {
    expect(claimError(found, [], 'sara', 'wrong guess')).toBeNull()
    expect(claimError(found, [], 'sara', '   ')).toBe('claim_empty')
  })
  it('refuses the finder, lost reports and returned items', () => {
    expect(claimError(found, [], 'finder', 'x')).toBe('claim_own')
    expect(claimError(lost, [], 'sara', 'x')).toBe('claim_unavailable')
    expect(claimError({ ...found, status: 'Returned' }, [], 'sara', 'x')).toBe('claim_unavailable')
  })
  it('refuses a second claim by the same student, even after a rejection', () => {
    expect(claimError(found, [rejected], 'omar', 'x')).toBe('claim_duplicate')
  })
  it('refuses new claims once one is approved', () => {
    expect(claimError(found, [approved], 'sara', 'x')).toBe('claim_taken')
  })
})

describe('reviewing', () => {
  it('is for admins and pending claims only', () => {
    expect(reviewError(false, pending, [pending], true)).toBe('not_admin')
    expect(reviewError(true, rejected, [rejected], true)).toBe('not_pending')
    expect(reviewError(true, pending, [pending], true)).toBeNull()
  })
  it('allows at most one approved claim per item', () => {
    const second = { claimant_id: 'sara', status: 'Pending' } as const
    expect(reviewError(true, second, [approved, second], true)).toBe('claim_taken')
    expect(reviewError(true, second, [approved, second], false)).toBeNull()
  })
})

describe('returning', () => {
  it('lets only an admin return a found item, and only with an approved claim', () => {
    expect(returnError(false, found, [approved])).toBe('not_admin')
    expect(returnError(true, found, [pending])).toBe('no_approved_claim')
    expect(returnError(true, found, [approved])).toBeNull()
  })
  it('stops the finder marking a found item returned', () => {
    expect(ownerStatusError(found, 'Returned')).toBe('not_admin')
    expect(ownerStatusError(found, 'Deleted')).toBeNull()
  })
  it('lets the owner close a lost report', () => {
    expect(ownerStatusError(lost, 'Returned')).toBeNull()
  })
})
