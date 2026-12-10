# Campus Lost & Found

A web application that helps students report items they found or lost on campus, claim them and privately contact each other. React + TypeScript + Vite in the browser, a small Node server and PostgreSQL behind it.

**Live app:** https://lost.elkyoubi.com

---

## 1. What is implemented

| Area | Features |
| --- | --- |
| Auth | Email/password sign-up (any valid email, a university domain is optional), email verification, login, logout, forgot password, password reset, persistent sessions, protected routes, translated auth errors |
| Home | Personalised welcome, report button, real database feed, image upload with progress, search by title/description, category, location and date filters, newest/oldest sort, pagination ("load more"), edit/delete for own posts |
| Lost reports | A second feed tab for lost items (photo optional); others reply with "I found this" and the owner closes the report |
| Claims | Found items carry a verification question; students claim them, Student Affairs approves or rejects and marks them returned |
| Contact | Contact button is the only conversation entry point; self-contact blocked; duplicates prevented; existing conversation is reused; linked to the exact found-item post |
| Chat | Conversation list with other student, item, last message, timestamp and unread badge; new messages and conversation updates by short polling; mark-as-read; auto-scroll; responsive list/thread layout; participant-only RLS |
| Settings | Avatar upload, full name, read-only email, password change, English/Arabic preference, notification preferences, logout, account deletion with typed confirmation |
| i18n | Full English and Arabic translations in separate JSON files, persisted language, document `dir` switching (RTL/LTR), logical CSS properties and flipped directional icons |
| UX | Loading skeletons, friendly empty states, toasts, Zod + React Hook Form validation, network and server error handling, lazy-loaded routes |

> **Notification preferences** are persisted on the profile and are available to a future delivery layer (a server job or database trigger). This release stores the user's choices; it does not send email or push notifications by itself.

---

## 2. Run it on your computer

You need [Node.js 24](https://nodejs.org). Nothing else: a PostgreSQL server comes with `npm install`.

```bash
npm install
cp .env.example .env        # PowerShell: copy .env.example .env
```

Then use three terminals in the project folder:

```bash
# terminal 1: the database (keep it open)
npm run db:local

# terminal 2: create the tables once, then start the API (keep it open)
npm run db:migrate
npm run server

# terminal 3: the web app
npm run dev                 # open http://localhost:5173
```

1. Register an account. No e-mail is sent locally: copy the confirmation link printed in terminal 2.
2. Register a second account the same way (use a private window) to try claims and chat.
3. Make one of them Student Affairs, then reload the page to see the Claims tab:
   ```bash
   npm run make-admin -- you@example.com
   ```

The data stays in `.pgdata/` and the photos in `uploads/`. Delete both to start over.

Only want to look around? `npm run demo` opens the app with fake data on http://localhost:5174, signed in as an admin, with no database or server.

**Your own PostgreSQL instead of `db:local`:** any PostgreSQL 16 or newer works. With Docker:
```bash
docker run --name clf-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=campus_lost_found -p 54329:5432 -d postgres:17
```
Otherwise put your connection strings in `.env`.

### Tests

```bash
npm run lint
npm run typecheck
npm test                    # unit tests (Vitest)
npm run bdd                 # Cucumber scenarios, against the demo backend
npm run test:integration    # the real server against a real PostgreSQL
npm run coverage            # both Vitest suites; fails below 80% (CI runs this)
npm run build
```

The integration tests start their own temporary PostgreSQL, or use `TEST_DATABASE_URL` (a superuser connection) as CI does. CI runs all of the above on every pull request.

---

### With Docker

```bash
docker compose up --build
```

Open http://localhost:8080. This runs PostgreSQL, the API and the web app in containers. E-mail links are printed in `docker compose logs api`. The live server does not use Docker (see Deployment).

## 3. Architecture

```
src/                          web app
  features/                   auth, home, found-items, claims, chat, settings
  lib/api/                    API client, row types, mappers, demo backend
  contexts/ routes/ i18n/     session, language, routing, en + ar
server/                       Node HTTP API (no framework)
  auth.ts                     accounts, sessions, e-mail links
  api.ts                      items, claims, chat, profile
  uploads.ts                  photos on disk
  db.ts, migrate.ts           database access and migration runner
  db/0000_compat.sql          what the migrations need on plain PostgreSQL
supabase/migrations/          the schema, row level security and rules (SQL)
```

The folder is still called `supabase/` because the schema was first written for Supabase. The files run unchanged on plain PostgreSQL; `0013` is the only addition.

**Layering:** components render props, hooks hold view state, services call the API, and the database enforces authorization. Every user request runs in a transaction as the role `authenticated` with the user's id, so row level security decides what can be read and written. The app logs in with a role that is not an owner or superuser and the server refuses to start otherwise.

**Routes:** `/`, `/chat`, `/chat/:conversationId`, `/settings` and `/claims` (admins) are protected. `/login`, `/register`, `/forgot-password`, `/reset-password` and `/auth/callback` are public.

### Security

- Passwords are hashed with scrypt. Session and e-mail tokens are random and only their hashes are stored.
- The session cookie is httpOnly and SameSite=Lax, and Secure in production.
- State-changing requests must carry the app's own `Origin`.
- Sign-in, sign-up, reset and upload requests are rate limited.
- Registration and "forgot password" answer the same whether or not the address exists.
- Uploads are limited in size, their type is read from the file bytes, and names are random.

---

## 4. Data retention on account deletion

Deleting an account removes the messages they sent or received in their conversations, those conversations, their posts and claims, their profile, their login and their uploaded photos. It cannot be undone and asks for `DELETE` to be typed.

---

## 5. Deployment

See [DEPLOY.md](DEPLOY.md).

---

## 6. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Sign-in or any save fails with "permission" | The page address differs from `APP_URL` (for example `127.0.0.1` instead of `localhost`). |
| The app stays on the sign-in screen or shows network errors | `npm run server` is not running, or `PORT` differs from the one Vite proxies to. |
| `ECONNREFUSED 127.0.0.1:54329` | Start `npm run db:local` first. |
| "Email not confirmed" | Open the link printed in the server terminal. |
| No Claims tab | Run `npm run make-admin -- your@email`, then reload. |

---

MIT licensed. Built for a university campus community.

## Credits
Abdullah Waleed built the first version of the app (React front end on Supabase).

