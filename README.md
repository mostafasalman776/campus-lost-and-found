# Campus Lost & Found

A complete full-stack web application that helps students report items they found on campus and privately contact the finder of an item they lost. Built with React + TypeScript + Vite and a real Supabase backend (Auth, PostgreSQL, Storage, Realtime).

> **No backend credentials are included in this repository.** Copy `.env.example` to `.env`, add your own Supabase URL and publishable/anon key, and apply the SQL migrations described below. The UI shows a clear configuration notice until the project is connected. A service role key is never used in the frontend.

---

## 1. What is implemented

| Area | Features |
| --- | --- |
| Auth | Email/password sign-up (any valid email — university domain is optional), email verification, login, logout, forgot password, password reset, persistent sessions, protected routes, translated auth errors |
| Home | Personalised welcome, report button, real database feed, image upload with progress, search by title/description, category, location and date filters, newest/oldest sort, pagination ("load more"), edit/delete for own posts |
| Lost reports | A second feed tab for lost items (photo optional); others reply with "I found this" and the owner closes the report |
| Claims | Found items carry a verification question; students claim them, Student Affairs approves or rejects and marks them returned |
| Contact | Contact button is the only conversation entry point; self-contact blocked; duplicates prevented; existing conversation is reused; linked to the exact found-item post |
| Chat | Conversation list with other student, item, last message, timestamp and unread badge; realtime messages and conversation updates; mark-as-read; auto-scroll; responsive list/thread layout; participant-only RLS |
| Settings | Avatar upload, full name, read-only email, password change, English/Arabic preference, notification preferences, logout, account deletion with typed confirmation |
| i18n | Full English and Arabic translations in separate JSON files, persisted language, document `dir` switching (RTL/LTR), logical CSS properties and flipped directional icons |
| UX | Loading skeletons, friendly empty states, toasts, Zod + React Hook Form validation, network/Supabase error handling, lazy-loaded routes |

> **Notification preferences** are persisted on the profile and are available to a future delivery layer (Edge Function or database trigger). This release stores the user's choices; it does not send email or push notifications by itself.

---

## 2. Architecture

```
src/
  assets/                     static assets
  components/
    common/                   Logo, Avatar, LanguageSwitcher, ConfirmDialog
    layout/                   BottomNav, ConfigurationBanner
    ui/                       Button, Field, Modal, Feedback, Switch
  contexts/                   AuthContext, LanguageContext, ToastContext
  features/
    auth/                     pages, components, services, types (auth)
    home/                     dashboard page, filters/header, feed hook
    found-items/              card, form, image uploader, item + storage services
    chat/                     list, thread, hooks, realtime service
    settings/                 settings panels, profile hook/service
  hooks/                      useDebounce
  layouts/                    AppLayout (bottom navigation shell)
  lib/supabase/               single client, DB types, row -> model mappers
  routes/                     route table and guards
  services/                   application error normalisation
  types/                      shared domain models
  utils/                      formatting, image validation, class names, notifications
  i18n/                       i18next config + locales/en + locales/ar
supabase/migrations/          schema, RLS, functions, storage, realtime, summaries
```

**Layering:** components render props only → hooks hold view state and orchestration → services own all Supabase calls → RLS enforces authorization in the database. Domain models use camelCase; DB rows are converted in `lib/supabase/mappers.ts`.

**Routes:** `/` (home), `/chat`, `/chat/:conversationId`, `/settings` are protected. `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` are public. `ProtectedRoute` and `PublicOnlyRoute` are centralised in `src/routes/Guards.tsx`.

---

## 3. Local setup

Requirements: Node.js 20+ (Node 24 recommended), npm, a Supabase project.

```bash
git clone <your-repository-url>
cd campus-lost-and-found
npm install
cp .env.example .env
```

Fill `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Find both values in **Supabase Dashboard → Project Settings → API**. Use the `anon` / `publishable` key only. Never paste a `service_role` key into a `VITE_` variable.

```bash
npm run dev      # http://localhost:5173
npm run build    # typecheck + production bundle in dist/
npm run preview  # preview the production bundle
npm run demo     # preview with fake data, no Supabase needed (port 5174, signed in as an admin)
```

### Tests

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm test           # unit tests for the claim rules (Vitest, tests/)
npm run bdd        # Cucumber scenarios (features/), run against the demo backend
```

CI runs all four plus the build on every pull request.

---

## 4. Supabase setup

### 4.1 Apply the database migrations

**Option A — SQL Editor (simple):** open the SQL Editor in your Supabase project and run these files in this exact order:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_functions.sql`
3. `supabase/migrations/0003_row_level_security.sql`
4. `supabase/migrations/0004_realtime.sql`
5. `supabase/migrations/0005_conversation_summaries.sql`
6. `supabase/migrations/0006_security_hardening.sql`
7. `supabase/migrations/0007_fix_delete_account.sql`
8. `supabase/migrations/0008_tighten_date_found.sql`
9. `supabase/migrations/0009_harden_open_conversation.sql`
10. `supabase/migrations/0010_soft_delete_and_dates.sql`
11. `supabase/migrations/0011_security_writes_and_listing.sql`
12. `supabase/migrations/0012_claims_and_lost_reports.sql`

An existing project only needs the files it has not run yet. **Run 0012 before deploying this version**: the app reads the new columns and tables.

### Student Affairs admin

Admins are set by hand; the app cannot change this flag. In the SQL Editor:

```sql
update public.profiles set is_admin = true where university_email = 'admin@example.com';
```

The user then reloads the app and sees the **Claims** tab.

**Option B — Supabase CLI:**

```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

`supabase/config.toml` sets the local dev site URL to `http://localhost:5173`.

### 4.2 Authentication

- Enable **Email** provider (Authentication → Providers).
- Keep **Confirm email** enabled so new users verify their address.
- Add these to **Authentication → URL Configuration → Redirect URLs**:
  - `http://localhost:5173/auth/callback`
  - `http://localhost:5173/reset-password`
  - your production equivalents, e.g. `https://your-domain.com/auth/callback`
- Set **Site URL** to your deployed origin.
- No domain restriction is applied: Gmail, Outlook, Yahoo, university and any other valid email addresses work. The registration page states that a university email is recommended but not required.

### 4.3 Optional demo data

Run `supabase/seed.sql` in the SQL Editor if you want demo posts. It creates two verified accounts (`finder.demo@example.com`, `owner.demo@example.com`) with password `CampusDemo123!`. **Do not run it in production.**

### 4.4 What the migrations create

- Tables: `profiles`, `found_items`, `conversations`, `messages`, with UUID keys, foreign keys, check constraints and indexes. A trigger creates a profile row for each new auth user and syncs email changes.
- RLS on all four tables:
  - Active posts are readable by authenticated users; owners can read, create, update and delete only their own posts.
  - Profiles are readable/editable only by their owner; a `SECURITY DEFINER` function exposes only name/avatar of other students.
  - Conversations are readable only by the two participants. There is deliberately **no INSERT policy**.
  - Messages are readable only by participants and insertable only with `sender_id = auth.uid()`; read receipts go through a function.
- Functions: `open_conversation(item_id)` (validates item, blocks self-contact, prevents duplicates, reuses existing conversation), `mark_conversation_read`, `get_unread_message_count`, `get_public_profiles`, `get_conversation_summaries`, `delete_my_account`.
- Storage buckets: `found-items` (public read, 5 MB, JPEG/PNG/WebP) and `avatars` (public read, 2 MB, JPEG/PNG/WebP). Write/delete policies require `auth.uid()` to match both the object owner and the first path segment.
- Realtime: `messages` and `conversations` are added to `supabase_realtime` with full replica identity. Realtime events are still subject to RLS.

**Security note:** all privileged functions are `SECURITY DEFINER` with `search_path = ''` and are granted only to `authenticated`. The service role key is never shipped to the browser. Supabase Advisor will still report these functions as "signed-in users can execute SECURITY DEFINER function" — that is intentional: they are the app's guarded API and each one validates `auth.uid()` in its body. It also reports the platform-owned `rls_auto_enable()` event-trigger function, which cannot be invoked as an RPC. Migration `0006` revokes `EXECUTE` on the two auth trigger functions (triggers still fire) and wraps `auth.uid()` in `(select ...)` in every policy to satisfy the `auth_rls_initplan` advisor. Unused-index notices are expected on an empty database.

---

## 5. Data retention on account deletion

`delete_my_account()` removes, in order: the user's objects in both storage buckets, messages they sent or messages in their conversations, all their conversations, all their found-item posts, their profile and the auth user. This is irreversible and requires typing `DELETE` in the confirmation dialog. Adjust this function if your institution must retain certain records.

---

## 6. Deployment

1. Create a production Supabase project (or reuse one) and apply the migrations.
2. Set the Site URL and add production redirect URLs as in §4.2.
3. Build with `npm run build`; deploy the `dist/` directory (Vercel, Netlify, Cloudflare Pages, Nginx, etc.).
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build-time environment variables in the host.
5. Configure SPA fallback so `/login`, `/chat/:id`, `/auth/callback`, etc. serve `index.html`.
   - Vercel: add a rewrite `{ "source": "/(.*)", "destination": "/index.html" }`.
   - Netlify: publish `dist` and add `/* /index.html 200` in `_redirects`.
6. Enable HTTPS — Supabase Auth and browser image uploads require a secure origin outside localhost.

---

## 7. Verification checklist

- Register with a Gmail address and with a university address; verify the confirmation email; sign in.
- Publish an item with JPG/PNG/WebP; confirm the image appears in the public URL and in the feed.
- As a second user, search/filter, click **Contact**, confirm you land in a conversation; reload the page and verify it is still listed for both users.
- Send messages in two browser windows and confirm realtime delivery and unread badges.
- Try to contact your own post (button is hidden; the RPC also rejects it) and confirm repeat contacts reuse the same conversation.
- As a second user, claim a found item; as an admin, approve it and mark it returned; confirm the finder has no "mark returned" button and a student cannot read `item_answers` of others.
- Edit and delete your own post; verify RLS blocks the same calls from another account (e.g. via the SQL editor with a JWT from the other user).
- Switch to Arabic and back: verify RTL layout, chat bubbles, form alignment and persistence after refresh.
- Test at mobile, tablet and desktop widths; confirm no horizontal overflow and bottom navigation spacing.

---

## 8. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| "Supabase is not configured" banner | `.env` missing, or placeholder values left in place. Restart `npm run dev` after editing. |
| "Email not confirmed" on login | Open the verification link, or disable confirmation in Supabase Auth settings for local testing. |
| Images fail to upload | Check bucket names, allowed MIME types, 5 MB limit, and that the user's JWT is present. Browser console shows the storage API response. |
| Empty feed with no errors | RLS requires an authenticated session; make sure you are signed in and that posts are `Active`. |
| Realtime messages do not arrive | Confirm migration `0004_realtime.sql` ran and the Realtime service is enabled for the project. |
| Account deletion fails | The `delete_my_account()` function must be owned by a role allowed to delete from `auth.users` (default in Supabase SQL Editor is `postgres`). |

---

MIT licensed. Built as a reference implementation for a university campus community.
