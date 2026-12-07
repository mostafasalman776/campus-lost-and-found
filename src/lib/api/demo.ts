/**
 * Local preview mode (`vite --mode demo`): an in-memory stand-in for the API in
 * server/. Dev server only, nothing is saved, and a page reload resets the data.
 * shortcut: covers only what the screens send; any e-mail and password signs in.
 */
import { claimError, ownerStatusError, postError, returnError, reviewError } from '../../features/claims/rules.ts'
import { feedConditions, PAGE_SIZE, type Condition } from '../../features/found-items/services/feedQuery.ts'
import type { FoundItemsFilter } from '../../types/models.ts'

type Row = Record<string, any>

const ME = '00000000-0000-4000-8000-000000000001'
const LINA = '00000000-0000-4000-8000-000000000002'
const OMAR = '00000000-0000-4000-8000-000000000003'
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()
const day = (days: number) => ago(days * 24).slice(0, 10)

/** Who the fake backend treats as signed in. The BDD steps switch it. */
export const demoSession = { userId: ME, signedIn: true }

const email = 'preview@example.com'

const item = (n: number, userId: string, title: string, category: string, location: string, photo: string | null, description: string, question: string | null = null, kind = 'found'): Row => ({
  id: `item-${n}`, user_id: userId, title, description, additional_details: null, category,
  image_url: photo && `https://images.unsplash.com/${photo}?w=900&q=80`, location_found: location,
  kind, verification_question: question,
  date_found: day(n), status: 'Active', created_at: ago(n * 20), updated_at: ago(n * 20),
})

export const tables: Record<string, Row[]> = {
  profiles: [
    { id: ME, full_name: 'Preview Student', university_email: email, avatar_url: null, preferred_language: 'en', notify_messages: true, notify_general: true, is_admin: true, created_at: ago(900) },
    { id: LINA, full_name: 'Lina Finder', university_email: null, avatar_url: null, preferred_language: 'en', notify_messages: true, notify_general: true, is_admin: false, created_at: ago(900) },
    { id: OMAR, full_name: 'Omar Hassan', university_email: null, avatar_url: null, preferred_language: 'en', notify_messages: true, notify_general: true, is_admin: false, created_at: ago(900) },
  ],
  found_items: [
    item(1, LINA, 'Black wireless headphones', 'Electronics', 'Library, 2nd floor', 'photo-1505740420928-5e560c06d30e', 'Found over-ear headphones on the seat next to the window. No visible damage.', 'What sticker is on the left ear cup?'),
    item(2, LINA, 'Blue backpack with keychain', 'Bags & Backpacks', 'Main gate', 'photo-1553062407-98eeb64c6a62', 'Blue backpack left near the entrance. Contains notebooks and a small keychain.', 'What is inside the front pocket?'),
    item(3, ME, 'Student ID card', 'Accessories', 'Science Building, Room 204', 'photo-1594223274512-ad4803739b7c', 'ID card found outside the lecture hall. Name is partially visible.', 'What is the last digit of the ID number?'),
    item(4, LINA, 'Silver keys', 'Keys', 'Building C', 'photo-1582139329536-e7284fece509', 'Two silver keys on a ring, found on a bench.'),
    item(5, LINA, 'Black leather wallet', 'Wallets & Money', 'Cafeteria', null, 'Lost my black wallet with a metro card inside.', null, 'lost'),
  ],
  item_answers: [
    { item_id: 'item-1', answer: 'A small panda' },
    { item_id: 'item-2', answer: 'A red calculator' },
    { item_id: 'item-3', answer: '7' },
  ],
  claims: [
    { id: 'claim-1', item_id: 'item-3', claimant_id: OMAR, answer: 'I think it is 7', status: 'Pending', created_at: ago(6) },
    { id: 'claim-2', item_id: 'item-3', claimant_id: LINA, answer: '4', status: 'Pending', created_at: ago(2) },
  ],
  conversations: [{ id: 'conv-1', found_item_id: 'item-1', student_id: ME, finder_id: LINA, created_at: ago(5) }],
  messages: [
    { id: 'm1', conversation_id: 'conv-1', sender_id: ME, content: 'Hi, I think those headphones are mine.', created_at: ago(4), is_read: true },
    { id: 'm2', conversation_id: 'conv-1', sender_id: LINA, content: 'Sure, can you tell me the brand?', created_at: ago(3), is_read: false },
  ],
}

const me = () => demoSession.userId
const mine = () => tables.conversations.filter((c) => c.student_id === me() || c.finder_id === me())
const messagesOf = (id: string) => tables.messages.filter((m) => m.conversation_id === id)
const unread = (list: Row[]) => list.filter((m) => m.sender_id !== me() && !m.is_read)

const profile = () => tables.profiles.find((p) => p.id === me())
const isAdmin = () => Boolean(profile()?.is_admin)
const claimsOf = (itemId: string) => (tables.claims as any[]).filter((c) => c.item_id === itemId)
const itemById = (id: string) => tables.found_items.find((i) => i.id === id) as any

class DemoError extends Error {}
const enforce = (code: string | null) => {
  if (code) throw new DemoError(code)
}

/** One feed condition, evaluated the way the database would. */
function matches(row: Row, { columns, op, value }: Condition) {
  return columns.some((column) => {
    const actual = String(row[column])
    if (op === 'ilike') return actual.toLowerCase().includes(value.slice(1, -1).replace(/\\(.)/g, '$1').toLowerCase())
    if (op === '<>') return actual !== value
    if (op === '>=') return actual >= value
    if (op === '<=') return actual <= value
    return actual === value
  })
}

/** Like the database trigger: the answer goes to item_answers and is never kept on the post. */
function storeAnswer(itemId: string, answer: unknown) {
  if (typeof answer !== 'string' || !answer.trim()) return
  const saved = tables.item_answers.find((a) => a.item_id === itemId)
  if (saved) saved.answer = answer.trim()
  else tables.item_answers.push({ item_id: itemId, answer: answer.trim() })
}

function ownItem(id: string) {
  const item = itemById(id)
  if (item?.user_id !== me()) throw new DemoError('not found')
  return item
}

function setStatus(id: string, status: string) {
  const item = ownItem(id)
  if (status !== 'Deleted') enforce(ownerStatusError(item, status))
  item.status = status
  return item
}

type Handler = (request: { params: string[]; query: URLSearchParams; body: Row }) => unknown

const ids = (query: URLSearchParams) => (query.get('ids') ?? '').split(',')

const routes: [string, RegExp, Handler][] = [
  ['GET', /^\/api\/auth\/session$/, () => ({ user: demoSession.signedIn ? { id: me(), email } : null })],
  ['POST', /^\/api\/auth\/(login|confirm)$/, () => {
    demoSession.signedIn = true
    return { user: { id: me(), email } }
  }],
  ['POST', /^\/api\/auth\/logout$/, () => {
    demoSession.signedIn = false
    return {}
  }],
  ['POST', /^\/api\/auth\/reset\/check$/, () => ({ valid: true })],
  ['POST', /^\/api\/auth\//, () => ({})],

  ['GET', /^\/api\/profile$/, () => profile() ?? null],
  ['PATCH', /^\/api\/profile$/, ({ body }) => Object.assign(profile()!, body)],
  ['GET', /^\/api\/profiles$/, ({ query }) => tables.profiles.filter((p) => ids(query).includes(p.id))],
  ['DELETE', /^\/api\/(account|uploads)$/, () => ({})],

  ['GET', /^\/api\/items$/, ({ query }) => {
    const filters = { ...Object.fromEntries(query), mineOnly: query.get('mineOnly') === 'true' } as unknown as FoundItemsFilter
    const conditions = feedConditions(filters, me())
    const rows = tables.found_items
      .filter((row) => conditions.every((condition) => matches(row, condition)))
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) * (filters.sort === 'oldest' ? 1 : -1))
    const start = (Number(filters.page) - 1) * PAGE_SIZE
    return { items: rows.slice(start, start + PAGE_SIZE), total: rows.length }
  }],
  ['GET', /^\/api\/items\/by-ids$/, ({ query }) => tables.found_items.filter((i) => ids(query).includes(i.id))],
  ['GET', /^\/api\/items\/locations$/, ({ query }) =>
    [...new Set(tables.found_items.filter((i) => i.kind === query.get('kind') && i.status !== 'Deleted').map((i) => i.location_found))].sort()],
  ['GET', /^\/api\/items\/([^/]+)$/, ({ params }) => itemById(params[0]) ?? null],
  ['POST', /^\/api\/items$/, ({ body }) => {
    const { verification_answer: answer, ...values } = body
    enforce(postError(values.kind, values.verification_question, answer))
    const row = { ...values, id: crypto.randomUUID(), user_id: me(), status: 'Active', created_at: ago(0), updated_at: ago(0) }
    tables.found_items.push(row)
    storeAnswer(row.id, answer)
    return row
  }],
  ['PATCH', /^\/api\/items\/([^/]+)$/, ({ params, body }) => {
    const { verification_answer: answer, ...values } = body
    const row = Object.assign(ownItem(params[0]), values)
    storeAnswer(row.id, answer)
    return row
  }],
  ['DELETE', /^\/api\/items\/([^/]+)$/, ({ params }) => setStatus(params[0], 'Deleted')],
  ['POST', /^\/api\/items\/([^/]+)\/close$/, ({ params }) => setStatus(params[0], 'Returned')],
  ['POST', /^\/api\/items\/([^/]+)\/return$/, ({ params }) => {
    const target = itemById(params[0])
    enforce(target ? returnError(isAdmin(), target, claimsOf(params[0])) : 'claim_unavailable')
    target.status = 'Returned'
    return {}
  }],

  // The two row level security rules that matter for the preview: who sees answers and claims.
  ['GET', /^\/api\/item-answers$/, ({ query }) =>
    tables.item_answers.filter((a) => ids(query).includes(a.item_id) && (isAdmin() || itemById(a.item_id)?.user_id === me()))],
  ['GET', /^\/api\/claims\/mine$/, () => tables.claims.filter((c) => c.claimant_id === me())],
  ['GET', /^\/api\/claims$/, () =>
    tables.claims
      .filter((c) => c.status !== 'Rejected' && (isAdmin() || c.claimant_id === me()))
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))],
  ['POST', /^\/api\/claims$/, ({ body: { itemId, answer } }) => {
    const target = itemById(itemId)
    enforce(target ? claimError(target, claimsOf(itemId), me(), answer) : 'claim_unavailable')
    tables.claims.push({ id: crypto.randomUUID(), item_id: itemId, claimant_id: me(), answer: answer.trim(), status: 'Pending', created_at: ago(0) })
    return {}
  }],
  ['POST', /^\/api\/claims\/([^/]+)\/review$/, ({ params, body: { approve } }) => {
    const claim = tables.claims.find((c) => c.id === params[0]) as any
    enforce(claim ? reviewError(isAdmin(), claim, claimsOf(claim.item_id), approve) : 'not_pending')
    claim.status = approve ? 'Approved' : 'Rejected'
    return {}
  }],

  ['GET', /^\/api\/conversations$/, () =>
    mine().map((c) => {
      const list = messagesOf(c.id)
      const last = list.at(-1)
      return { ...c, last_message_content: last?.content ?? null, last_message_created_at: last?.created_at ?? null, last_message_sender_id: last?.sender_id ?? null, unread_count: unread(list).length }
    })],
  ['POST', /^\/api\/conversations$/, ({ body: { itemId } }) => {
    let found = mine().find((c) => c.found_item_id === itemId)
    if (!found) {
      found = { id: crypto.randomUUID(), found_item_id: itemId, student_id: me(), finder_id: itemById(itemId).user_id, created_at: ago(0) }
      tables.conversations.push(found)
    }
    return { id: found.id }
  }],
  ['GET', /^\/api\/conversations\/([^/]+)\/messages$/, ({ params }) => messagesOf(params[0])],
  ['POST', /^\/api\/conversations\/([^/]+)\/messages$/, ({ params, body }) => {
    const message = { id: crypto.randomUUID(), conversation_id: params[0], sender_id: me(), content: body.content, created_at: ago(0), is_read: false }
    tables.messages.push(message)
    return message
  }],
  ['POST', /^\/api\/conversations\/([^/]+)\/read$/, ({ params }) => {
    unread(messagesOf(params[0])).forEach((m) => (m.is_read = true))
    return {}
  }],
  ['GET', /^\/api\/unread$/, () => ({ count: unread(tables.messages.filter((m) => mine().some((c) => c.id === m.conversation_id))).length })],
]

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export async function demoFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = new URL(path, 'http://demo.invalid')
  const body = typeof init.body === 'string' ? JSON.parse(init.body) : {}
  for (const [method, pattern, handle] of routes) {
    const match = method === (init.method ?? 'GET') && pattern.exec(url.pathname)
    if (!match) continue
    try {
      // A copy, as over the network: callers must not be able to edit the "database".
      return reply(structuredClone(handle({ params: match.slice(1), query: url.searchParams, body })))
    } catch (error) {
      if (error instanceof DemoError) return reply({ message: error.message }, 400)
      throw error
    }
  }
  return reply({ message: 'not found' }, 404)
}
