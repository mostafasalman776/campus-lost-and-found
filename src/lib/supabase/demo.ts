/**
 * Local preview mode (`vite --mode demo`): an in-memory stand-in for the Supabase
 * HTTP API. Dev server only, nothing is saved, and a page reload resets the data.
 * shortcut: covers only the queries this app sends, no RLS and no realtime.
 */
type Row = Record<string, any>

const ME = '00000000-0000-4000-8000-000000000001'
const LINA = '00000000-0000-4000-8000-000000000002'
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()
const day = (days: number) => ago(days * 24).slice(0, 10)

const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'preview@example.com', app_metadata: {}, user_metadata: {}, created_at: ago(900) }

const item = (n: number, userId: string, title: string, category: string, location: string, photo: string, description: string): Row => ({
  id: `item-${n}`, user_id: userId, title, description, additional_details: null, category,
  image_url: `https://images.unsplash.com/${photo}?w=900&q=80`, location_found: location,
  date_found: day(n), status: 'Active', created_at: ago(n * 20), updated_at: ago(n * 20),
})

const tables: Record<string, Row[]> = {
  profiles: [
    { id: ME, full_name: 'Preview Student', university_email: user.email, avatar_url: null, preferred_language: 'en', notify_messages: true, notify_general: true, created_at: ago(900) },
    { id: LINA, full_name: 'Lina Finder', university_email: null, avatar_url: null, preferred_language: 'en', notify_messages: true, notify_general: true, created_at: ago(900) },
  ],
  found_items: [
    item(1, LINA, 'Black wireless headphones', 'Electronics', 'Library, 2nd floor', 'photo-1505740420928-5e560c06d30e', 'Found over-ear headphones on the seat next to the window. No visible damage.'),
    item(2, LINA, 'Blue backpack with keychain', 'Bags & Backpacks', 'Main gate', 'photo-1553062407-98eeb64c6a62', 'Blue backpack left near the entrance. Contains notebooks and a small keychain.'),
    item(3, ME, 'Student ID card', 'Accessories', 'Science Building, Room 204', 'photo-1594223274512-ad4803739b7c', 'ID card found outside the lecture hall. Name is partially visible.'),
  ],
  conversations: [{ id: 'conv-1', found_item_id: 'item-1', student_id: ME, finder_id: LINA, created_at: ago(5) }],
  messages: [
    { id: 'm1', conversation_id: 'conv-1', sender_id: ME, content: 'Hi, I think those headphones are mine.', created_at: ago(4), is_read: true },
    { id: 'm2', conversation_id: 'conv-1', sender_id: LINA, content: 'Sure, can you tell me the brand?', created_at: ago(3), is_read: false },
  ],
}

const mine = () => tables.conversations.filter((c) => c.student_id === ME || c.finder_id === ME)
const messagesOf = (id: string) => tables.messages.filter((m) => m.conversation_id === id)
const unread = (list: Row[]) => list.filter((m) => m.sender_id !== ME && !m.is_read)

const rpc: Record<string, (args: Row) => unknown> = {
  get_public_profiles: ({ p_ids }) => tables.profiles.filter((p) => p_ids.includes(p.id)),
  get_unread_message_count: () => unread(tables.messages).length,
  mark_conversation_read: ({ p_conversation_id }) => unread(messagesOf(p_conversation_id)).map((m) => (m.is_read = true)).length,
  get_conversation_summaries: () =>
    mine().map((c) => {
      const list = messagesOf(c.id)
      const last = list.at(-1)
      return { ...c, last_message_content: last?.content ?? null, last_message_created_at: last?.created_at ?? null, last_message_sender_id: last?.sender_id ?? null, unread_count: unread(list).length }
    }),
  open_conversation: ({ p_found_item_id }) => {
    let found = mine().find((c) => c.found_item_id === p_found_item_id)
    if (!found) {
      const finder = tables.found_items.find((i) => i.id === p_found_item_id)!.user_id
      found = { id: crypto.randomUUID(), found_item_id: p_found_item_id, student_id: ME, finder_id: finder, created_at: ago(0) }
      tables.conversations.push(found)
    }
    return found.id
  },
}

/** One PostgREST condition such as `eq.Active` or `ilike.%bag%`. */
function matches(value: unknown, condition: string) {
  const [op, ...rest] = condition.split('.')
  const target = rest.join('.')
  if (op === 'ilike') return String(value).toLowerCase().includes(target.replace(/[%\\]/g, '').toLowerCase())
  if (op === 'in') return target.slice(1, -1).split(',').map((v) => v.replace(/"/g, '')).includes(String(value))
  if (op === 'neq') return String(value) !== target
  return String(value) === target
}

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', ...headers } })

export async function demoFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init)
  const url = new URL(request.url)
  const body = ['POST', 'PATCH'].includes(request.method) ? await request.json().catch(() => ({})) : {}

  if (url.pathname.startsWith('/auth/')) return json(url.pathname.endsWith('/user') ? user : {})
  if (url.pathname.startsWith('/storage/')) return json([])
  const name = url.pathname.split('/').pop()!
  if (url.pathname.includes('/rpc/')) return json(rpc[name]?.(body) ?? null)

  const table = (tables[name] ??= [])
  const filters = [...url.searchParams].filter(([key]) => !['select', 'order', 'offset', 'limit', 'columns'].includes(key))
  let rows = table.filter((row) =>
    filters.every(([key, value]) =>
      key === 'or'
        ? value.slice(1, -1).split(',').some((part) => matches(row[part.split('.')[0]], part.slice(part.indexOf('.') + 1)))
        : matches(row[key], value),
    ),
  )

  if (request.method === 'POST') {
    rows = [{ id: crypto.randomUUID(), created_at: ago(0), updated_at: ago(0), status: 'Active', is_read: false, ...body }]
    table.push(...rows)
  } else if (request.method === 'PATCH') rows.forEach((row) => Object.assign(row, body))
  else if (request.method === 'DELETE') tables[name] = table.filter((row) => !rows.includes(row))

  const [column, direction] = (url.searchParams.get('order') ?? '').split('.')
  if (column) rows = [...rows].sort((a, b) => String(a[column]).localeCompare(String(b[column])) * (direction === 'desc' ? -1 : 1))
  const total = rows.length
  const offset = Number(url.searchParams.get('offset') ?? 0)
  rows = rows.slice(offset, offset + Number(url.searchParams.get('limit') ?? 1000))

  const single = request.headers.get('Accept')?.includes('vnd.pgrst.object')
  return json(single ? rows[0] : rows, { 'Content-Range': `0-${Math.max(rows.length - 1, 0)}/${total}` })
}
