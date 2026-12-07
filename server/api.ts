import type pg from 'pg'
import { z } from 'zod'
import { feedConditions, PAGE_SIZE } from '../src/features/found-items/services/feedQuery.ts'
import { setSessionCookie } from './auth.ts'
import type { Config } from './config.ts'
import { asUser, type Db } from './db.ts'
import { HttpError, json, parse, type Context, type Route } from './http.ts'
import { removeUserFiles } from './uploads.ts'

const uuid = z.uuid()
const kind = z.enum(['found', 'lost'])
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const category = z.enum([
  'Electronics', 'Wallets & Money', 'Keys', 'Bags & Backpacks',
  'Books & Notebooks', 'Clothing', 'Accessories', 'Other',
])

const idList = (context: Context) => parse(z.array(uuid).max(500), context.url.searchParams.get('ids')?.split(',').filter(Boolean) ?? [])

const feedFilters = z.object({
  search: z.string().max(200).default(''),
  category: category.or(z.literal('')).default(''),
  location: z.string().max(200).default(''),
  sort: z.enum(['newest', 'oldest']).default('newest'),
  mineOnly: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  kind: kind.default('found'),
  from: date.or(z.literal('')).default(''),
  to: date.or(z.literal('')).default(''),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})

// Lengths and allowed values are enforced by the table constraints.
const itemFields = {
  title: z.string(),
  description: z.string(),
  additional_details: z.string().nullable().optional(),
  category: z.string(),
  image_url: z.string().nullable(),
  location_found: z.string(),
  date_found: date,
  verification_question: z.string().nullable().optional(),
  verification_answer: z.string().optional(),
}

const profilePatch = z.object({
  full_name: z.string().trim().min(2).max(120),
  avatar_url: z.string().max(300).nullable(),
  preferred_language: z.enum(['en', 'ar']),
  notify_messages: z.boolean(),
  notify_general: z.boolean(),
}).partial()

/** Column names come from the zod schemas above, never from the request. */
function columns(values: Record<string, unknown>) {
  const entries = Object.entries(values).filter(([, value]) => value !== undefined)
  if (!entries.length) throw new HttpError(400, 'invalid input')
  return { names: entries.map(([name]) => name), values: entries.map(([, value]) => value) }
}

function one(result: pg.QueryResult) {
  if (!result.rows[0]) throw new HttpError(404, 'not found')
  return result.rows[0]
}

async function updateItem(client: pg.PoolClient, userId: string, itemId: string, patch: Record<string, unknown>) {
  const { names, values } = columns(patch)
  const set = names.map((name, index) => `${name} = $${index + 3}`).join(', ')
  // Row level security also checks the owner; this turns "no rows" into a 404.
  return one(await client.query(`update public.found_items set ${set} where id = $1 and user_id = $2 returning *`, [parse(uuid, itemId), userId, ...values]))
}

export function dataRoutes(db: Db, config: Config): Route[] {
  const route = (method: string, path: RegExp, run: (client: pg.PoolClient, context: Context, userId: string) => Promise<unknown>): Route => ({
    method,
    path,
    handle: (context) => asUser(db, context.user!.id, (client) => run(client, context, context.user!.id)),
  })

  return [
    route('GET', /^\/api\/profile$/, async (client, _context, userId) =>
      (await client.query('select * from public.profiles where id = $1', [userId])).rows[0] ?? null),

    route('PATCH', /^\/api\/profile$/, async (client, context, userId) => {
      const { names, values } = columns(await json(context, profilePatch))
      const set = names.map((name, index) => `${name} = $${index + 2}`).join(', ')
      return one(await client.query(`update public.profiles set ${set} where id = $1 returning *`, [userId, ...values]))
    }),

    route('GET', /^\/api\/profiles$/, async (client, context) =>
      (await client.query('select * from public.get_public_profiles($1::uuid[])', [idList(context)])).rows),

    {
      method: 'DELETE',
      path: /^\/api\/account$/,
      async handle(context) {
        const userId = context.user!.id
        await asUser(db, userId, (client) => client.query('select public.delete_my_account()'))
        await removeUserFiles(config.uploadDir, userId)
        setSessionCookie(context.res, config, '')
        return {}
      },
    },

    route('GET', /^\/api\/items$/, async (client, context, userId) => {
      const filters = parse(feedFilters, Object.fromEntries(context.url.searchParams))
      const values: unknown[] = []
      const where = feedConditions(filters, userId)
        .map((condition) => {
          values.push(condition.value)
          return `(${condition.columns.map((column) => `${column} ${condition.op} $${values.length}`).join(' or ')})`
        })
        .join(' and ')
      const total = await client.query(`select count(*)::int as total from public.found_items where ${where}`, values)
      const rows = await client.query(
        `select * from public.found_items where ${where}
         order by created_at ${filters.sort === 'oldest' ? 'asc' : 'desc'}, id
         limit ${PAGE_SIZE} offset ${(filters.page - 1) * PAGE_SIZE}`,
        values,
      )
      return { items: rows.rows, total: total.rows[0].total }
    }),

    route('GET', /^\/api\/items\/by-ids$/, async (client, context) =>
      (await client.query('select * from public.found_items where id = any($1::uuid[])', [idList(context)])).rows),

    route('GET', /^\/api\/items\/locations$/, async (client, context) => {
      const { rows } = await client.query(
        "select distinct location_found from public.found_items where kind = $1 and status <> 'Deleted' order by location_found",
        [parse(kind, context.url.searchParams.get('kind'))],
      )
      return rows.map((row) => row.location_found)
    }),

    route('GET', /^\/api\/items\/([^/]+)$/, async (client, context) =>
      (await client.query('select * from public.found_items where id = $1', [parse(uuid, context.params[0])])).rows[0] ?? null),

    route('POST', /^\/api\/items$/, async (client, context, userId) => {
      const { names, values } = columns({ ...(await json(context, z.object({ ...itemFields, kind }))), user_id: userId })
      const slots = names.map((_name, index) => `$${index + 1}`).join(', ')
      return one(await client.query(`insert into public.found_items (${names.join(', ')}) values (${slots}) returning *`, values))
    }),

    route('PATCH', /^\/api\/items\/([^/]+)$/, async (client, context, userId) =>
      updateItem(client, userId, context.params[0], await json(context, z.object(itemFields).partial()))),

    // Soft delete: a hard delete would cascade to the conversations about this post.
    route('DELETE', /^\/api\/items\/([^/]+)$/, async (client, context, userId) =>
      updateItem(client, userId, context.params[0], { status: 'Deleted' })),

    // Lost reports only: the database refuses this for a found item.
    route('POST', /^\/api\/items\/([^/]+)\/close$/, async (client, context, userId) =>
      updateItem(client, userId, context.params[0], { status: 'Returned' })),

    route('POST', /^\/api\/items\/([^/]+)\/return$/, async (client, context) => {
      await client.query('select public.mark_item_returned($1)', [parse(uuid, context.params[0])])
      return {}
    }),

    route('GET', /^\/api\/item-answers$/, async (client, context) =>
      (await client.query('select * from public.item_answers where item_id = any($1::uuid[])', [idList(context)])).rows),

    route('GET', /^\/api\/claims\/mine$/, async (client, _context, userId) =>
      (await client.query('select * from public.claims where claimant_id = $1', [userId])).rows),

    // Row level security: an admin gets every open claim, a student only their own.
    route('GET', /^\/api\/claims$/, async (client) =>
      (await client.query("select * from public.claims where status in ('Pending', 'Approved') order by created_at")).rows),

    route('POST', /^\/api\/claims$/, async (client, context) => {
      const body = await json(context, z.object({ itemId: uuid, answer: z.string() }))
      await client.query('select public.submit_claim($1, $2)', [body.itemId, body.answer])
      return {}
    }),

    route('POST', /^\/api\/claims\/([^/]+)\/review$/, async (client, context) => {
      const body = await json(context, z.object({ approve: z.boolean() }))
      await client.query('select public.review_claim($1, $2)', [parse(uuid, context.params[0]), body.approve])
      return {}
    }),

    route('GET', /^\/api\/conversations$/, async (client) =>
      (await client.query('select * from public.get_conversation_summaries()')).rows),

    route('POST', /^\/api\/conversations$/, async (client, context) => {
      const body = await json(context, z.object({ itemId: uuid }))
      return one(await client.query('select public.open_conversation($1) as id', [body.itemId]))
    }),

    route('GET', /^\/api\/conversations\/([^/]+)\/messages$/, async (client, context) =>
      (await client.query('select * from public.messages where conversation_id = $1 order by created_at, id', [parse(uuid, context.params[0])])).rows),

    route('POST', /^\/api\/conversations\/([^/]+)\/messages$/, async (client, context, userId) => {
      const body = await json(context, z.object({ content: z.string().trim().min(1).max(2000) }))
      return one(await client.query(
        'insert into public.messages (conversation_id, sender_id, content) values ($1, $2, $3) returning *',
        [parse(uuid, context.params[0]), userId, body.content],
      ))
    }),

    route('POST', /^\/api\/conversations\/([^/]+)\/read$/, async (client, context) => {
      await client.query('select public.mark_conversation_read($1)', [parse(uuid, context.params[0])])
      return {}
    }),

    route('GET', /^\/api\/unread$/, async (client) =>
      ({ count: (await client.query('select public.get_unread_message_count() as count')).rows[0].count })),
  ]
}
