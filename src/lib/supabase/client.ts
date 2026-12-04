import { createClient } from '@supabase/supabase-js'
import type { Database } from './types'

/** Local preview with fake data (`npm run demo`). Always false in a production build. */
export const isDemo = import.meta.env.DEV && import.meta.env.MODE === 'demo'
if (isDemo) {
  const expires_at = Math.floor(Date.now() / 1000) + 31_536_000
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'preview@example.com' }
  localStorage.setItem('clf-auth', JSON.stringify({ access_token: 'demo', refresh_token: 'demo', token_type: 'bearer', expires_at, user }))
}

const url = isDemo ? 'https://demo.invalid' : import.meta.env.VITE_SUPABASE_URL
const anonKey = isDemo ? 'demo-key' : import.meta.env.VITE_SUPABASE_ANON_KEY

export const SUPABASE_URL = url || 'https://placeholder.supabase.co'
export const SUPABASE_ANON_KEY = anonKey || 'placeholder-key'

/**
 * The app never receives a service role key. When env variables are absent we
 * still create a client (with inert placeholders) so the UI can render a clear
 * configuration notice instead of crashing at module load.
 */
export const isSupabaseConfigured = Boolean(
  url && anonKey && !url.includes('YOUR_PROJECT_REF') && !anonKey.includes('YOUR_'),
)

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: isDemo ? { fetch: async (input, init) => (await import('./demo')).demoFetch(input, init) } : {},
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'clf-auth',
  },
})

export const STORAGE_BUCKETS = {
  foundItems: 'found-items',
  avatars: 'avatars',
} as const
