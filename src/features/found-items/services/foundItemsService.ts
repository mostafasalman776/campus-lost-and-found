import { supabase } from '@/lib/supabase/client'
import { mapFoundItem, mapPublicProfile } from '@/lib/supabase/mappers'
import type { FoundItemRow, FoundItemUpdate } from '@/lib/supabase/types'
import { AppError, toAppError } from '@/services/errors'
import type { FoundItem, FoundItemInput, FoundItemsFilter, ItemCategory, ItemKind } from '@/types/models'
import { applyFeedFilters } from './feedQuery'

export const PAGE_SIZE = 9

export const foundItemsService = {
  async list(filters: FoundItemsFilter, userId: string): Promise<{ items: FoundItem[]; total: number }> {
    const query = applyFeedFilters(supabase.from('found_items').select('*', { count: 'exact' }), filters, userId)

    const from = (filters.page - 1) * PAGE_SIZE
    const { data, error, count } = await query
      .order('created_at', { ascending: filters.sort === 'oldest' })
      .range(from, from + PAGE_SIZE - 1)

    if (error) throw toAppError(error)
    return { items: (data ?? []).map((row) => mapFoundItem(row as FoundItemRow)), total: count ?? 0 }
  },

  async getById(id: string): Promise<FoundItem | null> {
    const { data, error } = await supabase.from('found_items').select('*').eq('id', id).maybeSingle<FoundItemRow>()
    if (error) throw toAppError(error)
    return data ? mapFoundItem(data) : null
  },

  async getByIds(ids: string[]): Promise<FoundItem[]> {
    if (!ids.length) return []
    const { data, error } = await supabase.from('found_items').select('*').in('id', ids)
    if (error) throw toAppError(error)
    return (data ?? []).map((row) => mapFoundItem(row as FoundItemRow))
  },

  async create(userId: string, input: FoundItemInput): Promise<FoundItem> {
    const { data, error } = await supabase
      .from('found_items')
      .insert({
        user_id: userId,
        title: input.title.trim(),
        description: input.description.trim(),
        additional_details: input.additionalDetails?.trim() || null,
        category: input.category,
        image_url: input.imageUrl,
        location_found: input.locationFound.trim(),
        date_found: input.dateFound,
        kind: input.kind,
        verification_question: input.verificationQuestion?.trim() || null,
        verification_answer: input.verificationAnswer?.trim() || undefined,
      })
      .select('*')
      .single<FoundItemRow>()
    if (error) throw toAppError(error)
    return mapFoundItem(data)
  },

  async update(id: string, input: FoundItemInput): Promise<FoundItem> {
    // DB columns are snake_case; the form uses camelCase. Mapping here keeps
    // PostgREST from receiving unknown columns (which returns HTTP 400).
    const patch: FoundItemUpdate = {
      title: input.title.trim(),
      description: input.description.trim(),
      additional_details: input.additionalDetails?.trim() || null,
      category: input.category,
      image_url: input.imageUrl,
      location_found: input.locationFound.trim(),
      date_found: input.dateFound,
      verification_question: input.verificationQuestion?.trim() || null,
      verification_answer: input.verificationAnswer?.trim() || undefined,
    }
    const { data, error } = await supabase.from('found_items').update(patch).eq('id', id).select('*').single<FoundItemRow>()
    if (error) throw toAppError(error)
    return mapFoundItem(data)
  },

  async remove(id: string) {
    // Soft delete: a hard delete would cascade to the conversations about this post.
    const { error } = await supabase.from('found_items').update({ status: 'Deleted' }).eq('id', id)
    if (error) throw toAppError(error)
  },

  /** Lost reports only: found items are returned by Student Affairs. */
  async closeLostReport(id: string): Promise<FoundItem> {
    const { data, error } = await supabase
      .from('found_items')
      .update({ status: 'Returned' })
      .eq('id', id)
      .select('*')
      .single<FoundItemRow>()
    if (error) throw toAppError(error)
    return mapFoundItem(data)
  },

  async getPublicProfiles(ids: string[]) {
    if (!ids.length) return []
    const { data, error } = await supabase.rpc('get_public_profiles', { p_ids: ids })
    if (error) throw toAppError(error)
    return (data ?? []).map(mapPublicProfile)
  },

  async distinctLocations(kind: ItemKind): Promise<string[]> {
    const { data, error } = await supabase.from('found_items').select('location_found').eq('kind', kind).neq('status', 'Deleted').order('location_found')
    if (error) throw toAppError(error)
    return [...new Set((data ?? []).map((row) => (row as { location_found: string }).location_found))]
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
