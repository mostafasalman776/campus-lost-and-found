import type { FoundItemsFilter } from '../../../types/models'

const sanitize = (value: string) => value.trim().replace(/[%,()]/g, ' ')

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

type Query<Q> = {
  eq(column: string, value: string): Q
  neq(column: string, value: string): Q
  gte(column: string, value: string): Q
  lte(column: string, value: string): Q
  ilike(column: string, pattern: string): Q
  or(filters: string): Q
}

/** The feed's WHERE clause. Kept free of the app client so the BDD steps run the same code. */
export function applyFeedFilters<Q extends Query<Q>>(base: Q, filters: FoundItemsFilter, userId: string): Q {
  // Returned items leave the public feed; their owner still sees them under "My items".
  let query = filters.mineOnly ? base.neq('status', 'Deleted').eq('user_id', userId) : base.eq('status', 'Active')
  query = query.eq('kind', filters.kind)

  if (filters.search.trim()) {
    const term = sanitize(filters.search)
    query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`)
  }
  if (filters.category) query = query.eq('category', filters.category)
  if (filters.location.trim()) query = query.ilike('location_found', `%${escapeLike(filters.location.trim())}%`)
  if (filters.from) query = query.gte('date_found', filters.from)
  if (filters.to) query = query.lte('date_found', filters.to)
  return query
}
