import { supabase } from '@/lib/supabase/client'
import type { ClaimRow, ItemAnswerRow } from '@/lib/supabase/types'
import { foundItemsService } from '@/features/found-items/services/foundItemsService'
import { AppError, toAppError } from '@/services/errors'
import type { ClaimStatus, FoundItem } from '@/types/models'
import { RULE_ERRORS } from './rules'

export type AdminClaim = {
  id: string
  status: ClaimStatus
  answer: string
  correctAnswer: string | null
  createdAt: string
  claimantName: string
  item: FoundItem
}

/** The database raises rule codes; anything else is unexpected. */
function check(error: { message: string } | null) {
  if (!error) return
  const known = (RULE_ERRORS as readonly string[]).includes(error.message)
  throw known ? new AppError(`claims.errors.${error.message}`) : toAppError(error)
}

export const claimsService = {
  async submit(itemId: string, answer: string) {
    const { error } = await supabase.rpc('submit_claim', { p_item_id: itemId, p_answer: answer })
    check(error)
  },

  /** The signed-in student's own claims, keyed by item id. */
  async mine(userId: string): Promise<Record<string, ClaimStatus>> {
    const { data, error } = await supabase.from('claims').select('*').eq('claimant_id', userId)
    check(error)
    return Object.fromEntries(((data ?? []) as ClaimRow[]).map((row) => [row.item_id, row.status]))
  },

  /** Admin only (row level security): open claims on items that are still waiting. */
  async listOpen(): Promise<AdminClaim[]> {
    const { data, error } = await supabase
      .from('claims')
      .select('*')
      .in('status', ['Pending', 'Approved'])
      .order('created_at', { ascending: true })
    check(error)
    const claims = (data ?? []) as ClaimRow[]
    if (!claims.length) return []

    const itemIds = [...new Set(claims.map((claim) => claim.item_id))]
    const [items, profiles, answers] = await Promise.all([
      foundItemsService.getByIds(itemIds),
      foundItemsService.getPublicProfiles([...new Set(claims.map((claim) => claim.claimant_id))]),
      supabase.from('item_answers').select('*').in('item_id', itemIds),
    ])
    check(answers.error)

    return claims.flatMap((claim) => {
      const item = items.find((candidate) => candidate.id === claim.item_id)
      if (item?.status !== 'Active') return []
      return {
        id: claim.id,
        status: claim.status,
        answer: claim.answer,
        correctAnswer: ((answers.data ?? []) as ItemAnswerRow[]).find((row) => row.item_id === item.id)?.answer ?? null,
        createdAt: claim.created_at,
        claimantName: profiles.find((profile) => profile.id === claim.claimant_id)?.fullName ?? '',
        item,
      }
    })
  },

  async review(claimId: string, approve: boolean) {
    const { error } = await supabase.rpc('review_claim', { p_claim_id: claimId, p_approve: approve })
    check(error)
  },

  async markReturned(itemId: string) {
    const { error } = await supabase.rpc('mark_item_returned', { p_item_id: itemId })
    check(error)
  },
}
