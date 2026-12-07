import type { FoundItemsFilter } from '../../../types/models'

export const PAGE_SIZE = 9

/** Matches when any of the columns satisfies the comparison. */
export type Condition = {
  columns: string[]
  op: '=' | '<>' | '>=' | '<=' | 'ilike'
  value: string
}

const contains = (value: string) => `%${value.trim().replace(/[\\%_]/g, '\\$&')}%`

/**
 * The feed's WHERE clause. The server turns it into SQL and the demo backend (so
 * also the BDD steps) applies it in memory, so both follow the same rules.
 */
export function feedConditions(filters: FoundItemsFilter, userId: string): Condition[] {
  const is = (column: string, op: Condition['op'], value: string): Condition => ({ columns: [column], op, value })

  // Returned items leave the public feed; their owner still sees them under "My items".
  const conditions = filters.mineOnly
    ? [is('status', '<>', 'Deleted'), is('user_id', '=', userId)]
    : [is('status', '=', 'Active')]
  conditions.push(is('kind', '=', filters.kind))

  if (filters.search.trim()) conditions.push({ columns: ['title', 'description'], op: 'ilike', value: contains(filters.search) })
  if (filters.category) conditions.push(is('category', '=', filters.category))
  if (filters.location.trim()) conditions.push(is('location_found', 'ilike', contains(filters.location)))
  if (filters.from) conditions.push(is('date_found', '>=', filters.from))
  if (filters.to) conditions.push(is('date_found', '<=', filters.to))
  return conditions
}

/** The same filters as a query string for GET /api/items. */
export const feedParams = (filters: FoundItemsFilter) =>
  new URLSearchParams(Object.entries(filters).map(([key, value]): [string, string] => [key, String(value)])).toString()
