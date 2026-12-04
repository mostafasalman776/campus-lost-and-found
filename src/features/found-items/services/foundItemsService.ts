import { supabase } from '@/lib/supabase/client'
import { mapFoundItem, mapPublicProfile } from '@/lib/supabase/mappers'
import type { FoundItemRow, FoundItemUpdate } from '@/lib/supabase/types'
import { AppError, toAppError } from '@/services/errors'
import type { FoundItem, FoundItemInput, FoundItemsFilter, ItemCategory } from '@/types/models'

export const PAGE_SIZE = 9

const sanitize = (value: string) => value.trim().replace(/[%,()]/g, ' ')

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

export const foundItemsService = {
  async list(filters: FoundItemsFilter, userId: string): Promise<{ items: FoundItem[]; total: number }> {
    let query = supabase.from('found_items').select('*', { count: 'exact' })
    // Returned items leave the public feed; their owner still sees them under "My items".
    query = filters.mineOnly ? query.neq('status', 'Deleted') : query.eq('status', 'Active')

    if (filters.search.trim()) {
      const term = sanitize(filters.search)
      query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`)
    }
    if (filters.category) query = query.eq('category', filters.category)
    if (filters.location.trim()) query = query.ilike('location_found', `%${escapeLike(filters.location.trim())}%`)
    if (filters.mineOnly) query = query.eq('user_id', userId)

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

  async markReturned(id: string): Promise<FoundItem> {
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

  async distinctLocations(): Promise<string[]> {
    const { data, error } = await supabase.from('found_items').select('location_found').neq('status', 'Deleted').order('location_found')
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
