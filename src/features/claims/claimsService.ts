import { foundItemsService } from '@/features/found-items/services/foundItemsService'
import { api } from '@/lib/api/client'
import type { ClaimRow, ItemAnswerRow } from '@/lib/api/types'
import type { ClaimStatus, FoundItem } from '@/types/models'

export type AdminClaim = {
  id: string
  status: ClaimStatus
  answer: string
  correctAnswer: string | null
  createdAt: string
  claimantName: string
  item: FoundItem
}

export const claimsService = {
  async submit(itemId: string, answer: string) {
    await api('POST', '/api/claims', { itemId, answer })
  },

  /** The signed-in student's own claims, keyed by item id. */
  async mine(): Promise<Record<string, ClaimStatus>> {
    const rows = await api<ClaimRow[]>('GET', '/api/claims/mine')
    return Object.fromEntries(rows.map((row) => [row.item_id, row.status]))
  },

  /** Admin only (row level security): open claims on items that are still waiting. */
  async listOpen(): Promise<AdminClaim[]> {
    const claims = await api<ClaimRow[]>('GET', '/api/claims')
    if (!claims.length) return []

    const itemIds = [...new Set(claims.map((claim) => claim.item_id))]
    const [items, profiles, answers] = await Promise.all([
      foundItemsService.getByIds(itemIds),
      foundItemsService.getPublicProfiles([...new Set(claims.map((claim) => claim.claimant_id))]),
      api<ItemAnswerRow[]>('GET', `/api/item-answers?ids=${itemIds.join(',')}`),
    ])

    return claims.flatMap((claim) => {
      const item = items.find((candidate) => candidate.id === claim.item_id)
      if (item?.status !== 'Active') return []
      return {
        id: claim.id,
        status: claim.status,
        answer: claim.answer,
        correctAnswer: answers.find((row) => row.item_id === item.id)?.answer ?? null,
        createdAt: claim.created_at,
        claimantName: profiles.find((profile) => profile.id === claim.claimant_id)?.fullName ?? '',
        item,
      }
    })
  },

  async review(claimId: string, approve: boolean) {
    await api('POST', `/api/claims/${claimId}/review`, { approve })
  },

  async markReturned(itemId: string) {
    await api('POST', `/api/items/${itemId}/return`)
  },
}
