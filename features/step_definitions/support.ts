/**
 * The steps run the app's own feed query, API client and claim rules against the
 * demo backend (src/lib/api/demo.ts). The real database is covered separately by
 * tests/integration.
 */
import { Before } from '@cucumber/cucumber'
import { feedParams } from '../../src/features/found-items/services/feedQuery.ts'
import { demoFetch, demoSession, tables } from '../../src/lib/api/demo.ts'
import { ApiError, createRequest } from '../../src/lib/api/request.ts'
import type { ClaimRow, FoundItemInsert, FoundItemRow } from '../../src/lib/api/types.ts'
import en from '../../src/i18n/locales/en/translation.json' with { type: 'json' }
import type { FoundItemsFilter } from '../../src/types/models.ts'

export { en }

export const request = createRequest(demoFetch)

/** Runs a call and keeps the rule code it was refused with, if any. */
export async function attempt(call: () => Promise<unknown>) {
  state.error = ''
  try {
    await call()
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    state.error = error.message
  }
}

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
  await attempt(async () => {
    const row = await request<FoundItemRow>('POST', '/api/items', {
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
    state.itemId = row.id
  })
}

export async function feed(filters: Partial<FoundItemsFilter> = {}) {
  const base: FoundItemsFilter = { search: '', category: '', location: '', sort: 'newest', mineOnly: false, kind: 'found', from: '', to: '', page: 1 }
  return (await request<{ items: FoundItemRow[] }>('GET', `/api/items?${feedParams({ ...base, ...filters })}`)).items
}

export function itemByTitle(title: string) {
  return tables.found_items.find((i) => i.title === title) as FoundItemRow | undefined
}

export const claim = (itemId: string, answer: string) => attempt(() => request('POST', '/api/claims', { itemId, answer }))

/** The signed-in user's claim on an item, as the app would read it. */
export async function myClaim(itemId: string) {
  return (await request<ClaimRow[]>('GET', '/api/claims/mine')).find((row) => row.item_id === itemId)
}

export async function approve(itemId: string, claimant: string) {
  const row = tables.claims.find((c) => c.item_id === itemId && c.claimant_id === claimant)!
  await attempt(() => request('POST', `/api/claims/${row.id}/review`, { approve: true }))
}

export const markReturned = (itemId: string) => attempt(() => request('POST', `/api/items/${itemId}/return`))

/** A posted item whose claim by `claimant` is already approved. */
export async function postWithApprovedClaim(title: string, claimant: string) {
  await as('Finder', () => post({ title }))
  await as(claimant, () => claim(state.itemId, 'Panda'))
  await as('Admin', () => approve(state.itemId, claimant))
}
