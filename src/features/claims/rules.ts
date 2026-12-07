/**
 * The lost and found rules, with no I/O. The demo backend and the BDD steps run
 * these; supabase/migrations/0012 enforces the same codes in the database.
 */
export type ItemKind = 'found' | 'lost'
export type ClaimStatus = 'Pending' | 'Approved' | 'Rejected'
export type RuleItem = { kind: ItemKind; status: string; user_id: string }
export type RuleClaim = { claimant_id: string; status: ClaimStatus }

export const RULE_ERRORS = [
  'question_required', 'claim_empty', 'claim_own', 'claim_unavailable',
  'claim_duplicate', 'claim_taken', 'not_admin', 'not_pending', 'no_approved_claim',
] as const
export type RuleError = (typeof RULE_ERRORS)[number]

const hasApproved = (claims: readonly RuleClaim[]) => claims.some((claim) => claim.status === 'Approved')

export function postError(kind: ItemKind, question?: string | null, answer?: string | null): RuleError | null {
  return kind === 'found' && !(question?.trim() && answer?.trim()) ? 'question_required' : null
}

/** `claims` are the existing claims on this item. A wrong answer is not an error: Student Affairs decides. */
export function claimError(item: RuleItem, claims: readonly RuleClaim[], userId: string, answer: string): RuleError | null {
  if (item.kind !== 'found' || item.status !== 'Active') return 'claim_unavailable'
  if (item.user_id === userId) return 'claim_own'
  if (claims.some((claim) => claim.claimant_id === userId)) return 'claim_duplicate'
  if (hasApproved(claims)) return 'claim_taken'
  return answer.trim() ? null : 'claim_empty'
}

export function reviewError(isAdmin: boolean, claim: RuleClaim, claims: readonly RuleClaim[], approve: boolean): RuleError | null {
  if (!isAdmin) return 'not_admin'
  if (claim.status !== 'Pending') return 'not_pending'
  return approve && hasApproved(claims) ? 'claim_taken' : null
}

export function returnError(isAdmin: boolean, item: RuleItem, claims: readonly RuleClaim[]): RuleError | null {
  if (!isAdmin) return 'not_admin'
  if (item.kind !== 'found' || item.status !== 'Active') return 'claim_unavailable'
  return hasApproved(claims) ? null : 'no_approved_claim'
}

/** A direct status change by the post's owner (not through the admin actions). */
export function ownerStatusError(item: RuleItem, next: string): RuleError | null {
  const reopensOrReturns = next !== item.status && next !== 'Deleted'
  return item.kind === 'found' && reopensOrReturns ? 'not_admin' : null
}
