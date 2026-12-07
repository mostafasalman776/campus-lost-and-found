// Usage: npm run make-admin -- someone@example.com
import pg from 'pg'
import { loadEnv, required } from './env.ts'

loadEnv()
const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Usage: npm run make-admin -- someone@example.com')
  process.exit(1)
}

const client = new pg.Client({ connectionString: required('DATABASE_ADMIN_URL') })
await client.connect()
const result = await client.query(
  'update public.profiles set is_admin = true where id = (select id from auth.users where email = $1)',
  [email],
)
await client.end()

if (!result.rowCount) {
  console.error(`No account with the e-mail ${email}. Register first.`)
  process.exit(1)
}
console.log(`${email} is now a Student Affairs admin. Reload the app to see the Claims tab.`)
