import { api } from '@/lib/api/client'
import { mapFoundItem, mapPublicProfile } from '@/lib/api/mappers'
import type { FoundItemInsert, FoundItemRow, PublicProfileRow } from '@/lib/api/types'
import { AppError } from '@/services/errors'
import type { FoundItem, FoundItemInput, FoundItemsFilter, ItemCategory, ItemKind } from '@/types/models'
import { feedParams } from './feedQuery'

export { PAGE_SIZE } from './feedQuery'

/** The form uses camelCase, the API takes the column names. */
const toRow = (input: FoundItemInput): FoundItemInsert => ({
  title: input.title.trim(),
  description: input.description.trim(),
  additional_details: input.additionalDetails?.trim() || null,
  category: input.category,
  image_url: input.imageUrl,
  location_found: input.locationFound.trim(),
  date_found: input.dateFound,
  verification_question: input.verificationQuestion?.trim() || null,
  verification_answer: input.verificationAnswer?.trim() || undefined,
})

export const foundItemsService = {
  async list(filters: FoundItemsFilter): Promise<{ items: FoundItem[]; total: number }> {
    const { items, total } = await api<{ items: FoundItemRow[]; total: number }>('GET', `/api/items?${feedParams(filters)}`)
    return { items: items.map(mapFoundItem), total }
  },

  async getById(id: string): Promise<FoundItem | null> {
    const row = await api<FoundItemRow | null>('GET', `/api/items/${id}`)
    return row ? mapFoundItem(row) : null
  },

  async getByIds(ids: string[]): Promise<FoundItem[]> {
    if (!ids.length) return []
    return (await api<FoundItemRow[]>('GET', `/api/items/by-ids?ids=${ids.join(',')}`)).map(mapFoundItem)
  },

  async create(input: FoundItemInput): Promise<FoundItem> {
    return mapFoundItem(await api<FoundItemRow>('POST', '/api/items', { ...toRow(input), kind: input.kind }))
  },

  async update(id: string, input: FoundItemInput): Promise<FoundItem> {
    return mapFoundItem(await api<FoundItemRow>('PATCH', `/api/items/${id}`, toRow(input)))
  },

  async remove(id: string) {
    await api('DELETE', `/api/items/${id}`)
  },

  /** Lost reports only: found items are returned by Student Affairs. */
  async closeLostReport(id: string): Promise<FoundItem> {
    return mapFoundItem(await api<FoundItemRow>('POST', `/api/items/${id}/close`))
  },

  async getPublicProfiles(ids: string[]) {
    if (!ids.length) return []
    return (await api<PublicProfileRow[]>('GET', `/api/profiles?ids=${ids.join(',')}`)).map(mapPublicProfile)
  },

  async distinctLocations(kind: ItemKind): Promise<string[]> {
    return api<string[]>('GET', `/api/items/locations?kind=${kind}`)
  },

  assertCategory(value: string): ItemCategory {
    const categories: ItemCategory[] = [
      'Electronics', 'Wallets & Money', 'Keys', 'Bags & Backpacks',
      'Books & Notebooks', 'Clothing', 'Accessories', 'Other',
    ]
    if (!categories.includes(value as ItemCategory)) throw new AppError('errors.unexpected')
    return value as ItemCategory
  },
}
