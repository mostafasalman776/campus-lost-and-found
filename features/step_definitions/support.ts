/**
 * The steps run the app's own feed query and claim rules against the demo
 * backend (src/lib/supabase/demo.ts). They do not exercise the real database.
 */
import { Before } from '@cucumber/cucumber'
import { createClient } from '@supabase/supabase-js'
import { applyFeedFilters } from '../../src/features/found-items/services/feedQuery.ts'
import { demoFetch, demoSession, tables } from '../../src/lib/supabase/demo.ts'
import type { Database, FoundItemInsert, FoundItemRow } from '../../src/lib/supabase/types.ts'
import en from '../../src/i18n/locales/en/translation.json' with { type: 'json' }
import type { FoundItemsFilter } from '../../src/types/models.ts'

export { en }

export const client = createClient<Database>('https://demo.invalid', 'demo-key', {
  global: { fetch: demoFetch },
  auth: { persistSession: false, autoRefreshToken: false },
})

/** What the current scenario is about. */
export const state = {
  itemId: '',
  answer: '',
  error: '',
  draft: {} as Partial<FoundItemInsert>,
  results: [] as FoundItemRow[],
}

Before(() => {
  for (const rows of Object.values(tables)) rows.length = 0
  Object.assign(state, { itemId: '', answer: '', error: '', draft: {}, results: [] })
  addUser('Finder')
  addUser('Student')
  addUser('Admin', true)
  signIn('Student')
})

export function addUser(name: string, isAdmin = false) {
  if (!tables.profiles.some((p) => p.id === name)) tables.profiles.push({ id: name, full_name: name, is_admin: isAdmin })
}

export function signIn(name: string) {
  addUser(name)
  demoSession.userId = name
}

/** Runs `action` as another user, then restores the signed-in one. */
export async function as<T>(name: string, action: () => PromiseLike<T>): Promise<T> {
  const previous = demoSession.userId
  signIn(name)
  try {
    return await action()
  } finally {
    demoSession.userId = previous
  }
}

export async function post(fields: Partial<FoundItemInsert>) {
  const { data, error } = await client
    .from('found_items')
    .insert({
      user_id: demoSession.userId,
      title: 'Item',
      description: 'Posted by a test scenario',
      category: 'Other',
      image_url: 'photo.jpg',
      location_found: 'Library',
      date_found: '2026-12-01',
      kind: 'found',
      verification_question: 'What sticker is on it?',
      verification_answer: 'Panda',
      ...fields,
    })
    .select('*')
    .single<FoundItemRow>()
  state.error = error?.message ?? ''
  if (data) state.itemId = data.id
}

export async function feed(filters: Partial<FoundItemsFilter> = {}) {
  const base: FoundItemsFilter = { search: '', category: '', location: '', sort: 'newest', mineOnly: false, kind: 'found', from: '', to: '', page: 1 }
  const { data, error } = await applyFeedFilters(client.from('found_items').select('*'), { ...base, ...filters }, demoSession.userId)
  if (error) throw new Error(error.message)
  return (data ?? []) as FoundItemRow[]
}

export function itemByTitle(title: string) {
  return tables.found_items.find((i) => i.title === title) as FoundItemRow | undefined
}

export async function claim(itemId: string, answer: string) {
  const { error } = await client.rpc('submit_claim', { p_item_id: itemId, p_answer: answer })
  state.error = error?.message ?? ''
}

/** The signed-in user's claim on an item, as the app would read it. */
export async function myClaim(itemId: string) {
  const { data } = await client.from('claims').select('*').eq('item_id', itemId).eq('claimant_id', demoSession.userId)
  return data?.[0]
}

export async function approve(itemId: string, claimant: string) {
  const row = tables.claims.find((c) => c.item_id === itemId && c.claimant_id === claimant)!
  const { error } = await client.rpc('review_claim', { p_claim_id: row.id, p_approve: true })
  state.error = error?.message ?? ''
}

export async function markReturned(itemId: string) {
  const { error } = await client.rpc('mark_item_returned', { p_item_id: itemId })
  state.error = error?.message ?? ''
}

/** A posted item whose claim by `claimant` is already approved. */
export async function postWithApprovedClaim(title: string, claimant: string) {
  await as('Finder', () => post({ title }))
  await as(claimant, () => claim(state.itemId, 'Panda'))
  await as('Admin', () => approve(state.itemId, claimant))
}
