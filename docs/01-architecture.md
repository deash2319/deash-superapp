# Architecture

## Stack
- **Frontend/server:** Next.js (App Router) + TypeScript, deployed on Vercel (Hobby).
- **Data/auth/storage:** one Supabase project (free tier).
- **Styling:** Tailwind + CSS variables; shadcn/ui primitives that read theme tokens (shared design system, per-app themes).
- **AI:** Vercel AI SDK (or equivalent) behind our own `ai` helper so providers are swappable. Available from Phase 1 (ADR-0002).
- **Testing:** Vitest, Testing Library, pgTAP (`supabase test db`), Playwright.
- **Install:** every mini-app is its own installable PWA icon; the shell is one too.

```mermaid
flowchart LR
  subgraph Vercel [One Vercel project]
    Shell[Shell: directory, auth, settings]
    Apps[Mini-apps: /fitness /macros /calendar /crochet /travel /pins /inbox]
    API[Route handlers: /api/*]
    MCP[/api/mcp - MCP server/]
    TG[/api/telegram - bot webhook/]
    Cron[Daily cron: heartbeat]
  end
  subgraph Supabase [One Supabase project]
    Core[(core schema)]
    AppSchemas[(fitness, macros, calendar, crochet, travel, pins, inbox)]
    Storage[(Storage buckets)]
    Jobs[(core.jobs queue)]
  end
  Shell --> Core
  Apps --> AppSchemas
  API --> Gemini[Gemini / other AI]
  Claude[Claude app / Claude Code] --> MCP
  Telegram[Telegram] --> TG
  Worker[Local worker + ComfyUI] <--> Jobs
  Cron --> Core
  GH[GitHub Action: weekly pg_dump] --> Supabase
```

## Repo layout
```
src/
  app/
    (shell)/                   # home directory, settings, integrations, login
    (apps)/<slug>/             # thin routes: layout.tsx (app theme, install metadata), page.tsx, [id]/page.tsx
    api/
      cron/heartbeat/route.ts
      friends/route.ts         # public: friends' apps read a card with their key (ADR-0029)
      telegram/route.ts
      mcp/route.ts
      ai/[task]/route.ts
    manifests/[slug]/route.ts  # generates each app's web manifest from its <slug>.manifest.ts
    icons/[slug]/[size]/route.tsx  # placeholder app icons
  proxy.ts                     # refreshes the session; shows sign-in to signed-out visitors
  apps/
    <slug>/                    # standard app shape — see 04-engineering-standards.md §1
      README.md  <slug>.manifest.ts  index.ts  <slug>.theme.css
      domain/  application/  infrastructure/  server/  ui/
    registry.ts                # imports every manifest → directory, manifests, MCP tools
  integrations/                # server-only (ai, gemini, telegram, comfy)
  lib/
    hooks/                     # shared client hooks
    supabase/                  # server, session (proxy) and admin (scheduled jobs) clients
                               # read-claims.ts checks a sign-in with keys built in by next.config.ts
    ui/                        # design-system primitives + tokens
    auth/                      # shell sign-in: actions, form (the one Supabase use outside infrastructure/)
    result.ts                  # Result<T, E>
templates/app/                 # scaffold used by `pnpm new-app <slug>`
scripts/
  new-app.ts
  import/<source>.ts           # idempotent imports (old apps, Telegram)
supabase/
  migrations/                  # <timestamp>_<slug>_<change>.sql
  tests/<slug>/                # pgTAP RLS + constraint tests
docs/
  00…05 (this Project's docs)
  decisions/NNNN-<title>.md    # ADRs
  progress/phase-N.md          # archived PROGRESS.md entries per phase
.github/workflows/
  ci.yml                       # typecheck, lint, unit, build, RLS, end-to-end, generated-app and restore checks
  smoke.yml                    # Playwright against a Vercel preview (idle while previews are off, ADR-0009)
  migrate.yml                  # apply migrations after merge
  backup.yml                   # weekly encrypted database dump
CLAUDE.md
TODO.md                        # current-phase next actions only (≤ ~30 lines)
PROGRESS.md                    # session log, newest first (last ~10 entries; older → docs/progress/)
LESSONS.md                     # gotchas pending promotion into standards / CLAUDE.md / scaffold (≤ ~20)
```

No `BACKLOG.md`: the backlog is the Parking lot in `02-roadmap.md`.

### Where the backend lives
There is no separate backend. The API is the Next.js server code in this repo, run by Vercel as serverless functions: server actions (`src/apps/<slug>/server/<slug>.actions.ts`) and route handlers (`src/app/api/*`). Queries are TypeScript in each app's `infrastructure/` repositories. Supabase holds data, auth and file storage; the schema, RLS policies and indexes are SQL migrations in git.

Each app's first screen is read on the server in its layout (`AppFrame`, ADR-0015); server actions are for changes only. Who is asking and their household come from `getViewer()` (token claim `household_id`); names, colours and how the asker sees each app from `getHubContext()`, read once per request.

Export / lock-in: Supabase is plain Postgres (`pg_dump` gets everything) and Supabase calls exist only in `infrastructure/`, so swapping the database means rewriting repositories. The real lock-in points are Supabase Auth (`auth.users`, OTP), Storage, and RLS policies that use `auth.uid()`. Keep business logic in TypeScript, not in database functions or triggers.

### App manifest (example)
```ts
export const manifest = {
  slug: 'crochet',
  name: 'sleepyloops',
  shortName: 'sleepyloops',
  description: 'Yarn stash', // one line on the hub tile
  icon: SpoolIcon, // lucide icon on the hub tile
  theme: { accent: '#c9a0dc', background: '#fdf8f4' }, // hex: used by the manifest and icons
  integrations: ['ai'],
  status: 'active', // 'active' | 'beta' | 'archived'
} as const satisfies AppManifest
```

`tabs` (optional) lists an app's main screens for the sidebar and its bottom bar.

## Per-app install (separate home-screen icons)
Each mini-app installs as its own icon that opens straight into that app.
- `/manifests/[slug]` returns a web manifest built from `<slug>.manifest.ts`: distinct `id`, `name`, `short_name`, `icons`, `start_url: '/<slug>'`, `scope: '/<slug>'` (scope is a prefix match, so a trailing slash would exclude the start page; no slug may start another), `display: 'standalone'`, `theme_color`/`background_color` from the app theme.
- Each app's `layout.tsx` sets Next metadata: `manifest: '/manifests/<slug>'`, `icons.apple` (180×180 apple-touch-icon), `appleWebApp.title`. iOS uses these for "Add to Home Screen".
- The shell has its own manifest (`/manifests/shell`, `scope: '/'`) for the directory. `app/manifest.ts` is not used: it would override the per-app link.
- Icons are generated by `/icons/[slug]/[size]` (the app's initial on its accent colour) until real artwork is drawn. An app with artwork sets `installIcons: 'files'` in its manifest and puts `180.png`, `192.png`, `512.png` and `maskable-512.png` in `public/icons/<slug>/`; a test fails if any is missing.
- Signed-out visitors get the sign-in form at the address they opened (a rewrite), so it stays in the app's scope. The one public page is the wedding guest page at `/rsvp`, which guests open with their own code instead (ADR-0018); the one public route besides the scheduled jobs is `/api/friends`, which checks friends' keys (ADR-0029), and Claude's connector at `/api/mcp`, which checks its own token (ADR-0035).
- To install: open `/<slug>` in Safari/Chrome → Share → Add to Home Screen. The directory can show a short "Add to home screen" hint per app.
- **Sign-in keys:** the build reads Supabase's public sign-in keys once (`next.config.ts`), so checking who is signed in needs no request. A key added later is fetched when first seen. **After revoking a key in Supabase, redeploy**, or the pages go on accepting it until the next deploy; the database makes its own check either way.
- **Auth caveat:** installed web apps on iOS may keep their own login session separate from Safari, so each new icon may need a one-time sign-in. That's why we use **email OTP codes** instead of magic links. Verify during Phase 0 on both phones.
- Links between apps stay inside the same icon unless they leave that app's scope; keep cross-app jumps rare.

## Database

### `core` schema
| Table | Purpose |
|---|---|
| `profiles` | one row per auth user (display name, avatar, colour) |
| `households` / `household_members` | the two of us; every app row hangs off `household_id` |
| `user_app_prefs` | pinned/hidden/order, light or dark, time zone and Calendar's laptop settings, per user per app |
| `integrations` | which integrations are enabled + non-secret config (never keys) |
| `jobs` | queue for long/offline work (ComfyUI, agent tasks, imports) |
| `activity_log` | lightweight audit + "recent" feed on the home screen |
| `feedback` | ideas and bug reports written from any app's Settings (app slug + screen), read in the hub's Feedback tab |
| `push_subscriptions` | one row per phone signed up for notifications, private to its owner (ADR-0010) |
| `activity_burns` | calories burnt by exercise, written by Gym per finished workout and read by Macros (ADR-0017) |
| `hub_prefs` | each person's hub home: style and widgets per screen (laptop, phone), backdrop and what falls; private to them (ADR-0025) |
| `moods` | one face per person per day, seen by both, written only by its owner (ADR-0025) |
| `heartbeat` | one insert per day from cron (keeps project awake) |

The soft-delete columns below apply to `core` tables too, except `heartbeat` (ADR-0003). `households`, `household_members` and `profiles` are the identity tables: they have no `household_id` of their own where it would be circular or per person, and households and memberships are written only by an admin.

### Per-app schemas
- Schema name = app slug, lowercase (`fitness`, `macros`, …). Postgres folds unquoted names to lowercase, so no mixed-case names (ADR-0001).
- Every table: `id uuid`, `household_id`, `created_by`, `created_at`, `updated_at`, `is_deleted boolean not null default false`, `deleted_at timestamptz`, `deleted_by uuid`.
- **Deletes are soft** (ADR-0003). Repositories set `is_deleted` and filter `is_deleted = false` on reads. `DELETE` is revoked from `authenticated`; only the service role (imports, retention jobs) can hard delete. RLS stays membership-only and does not hide deleted rows (keeps undelete and imports possible).
- **Everything is household-owned.** RLS on every table: `core.is_household_member(household_id)`. `created_by` is for "who added this", not access control. The exceptions are a private row (ADR-0008), which adds `owner_id` and only its owner can read or write (Money's Mine), and Nook's libraries (ADR-0032), which the household reads and only the owner writes. Server code reads private tables with the user's session, never the service role.
- **`anon` reaches no table.** The only thing `anon` may do is run the `wedding_public` functions of the wedding guest page, which take a code session's token and touch only that guest's group (ADR-0018).
- **Friends' apps reach no table.** `/api/friends` runs on our server with the service role, as the scheduled jobs do, and reads for the one person a friend's key leads to (ADR-0029).
- **Import-ready columns** on tables that may receive imported data: `source text not null default 'app'` (`app` | `telegram` | `legacy`) and `source_ref text`, with a partial unique index `unique (household_id, source, source_ref) where not is_deleted`. Imports upsert on that key and set `created_at` to the original timestamp. A re-import skips rows that are soft-deleted, so deleted items don't come back.
- Add each app schema to Supabase **Data API → exposed schemas**, and grant usage to `authenticated`.
- Types: `supabase gen types typescript --schema core,fitness,macros,calendar,crochet,travel,inbox,nook,pins` into `src/lib/supabase/types.ts`.
- Cross-app references store the other row's id + app slug; no foreign keys across app schemas, so any app stays deletable.
- Schema changes are additive first (add → backfill → switch → drop later).

### Storage
One bucket per app, named `<slug>-<kind>` (`crochet-photos`, `macros-photos`, `inbox-files`, `pins-media`, `nook-covers`), paths `<household_id>/<yyyy>/<file>`. Compress images client-side before upload (and in import scripts). Files of soft-deleted rows stay until a retention job exists (Parking lot).

## Data imports
- One script per source under `scripts/import/`, run locally with the service-role key (never shipped to the client).
- Idempotent: upsert on `(household_id, source, source_ref)`; dry-run mode first; tested against a fixture.
- Telegram: parse the Telegram Desktop JSON export; map each topic to its destination (see `03-app-catalog.md`); map sender → `profiles.id`; upload photos to the right bucket.

## Keep-alive & safety
- **Heartbeat:** Vercel cron (Hobby = at most once/day) → `/api/cron/heartbeat` → inserts into `core.heartbeat`. Protect with `CRON_SECRET`.
- **Minute jobs:** Supabase `pg_cron` runs app jobs every minute; when something is due, `core.call_cron_route` calls `/api/cron/<route>` with the site address and `CRON_SECRET` kept in Supabase Vault (ADR-0010). Used for push reminders, and hourly for Money's shared bills that wait to be sorted, which a trigger also asks for right after a save (ADR-0033).
- **Backup:** weekly GitHub Action runs `scripts/backup.sh` (`supabase db dump`), encrypts it and keeps it 90 days as a workflow artifact. Storage files are not included. CI restores a dump into an empty database; restore real data once by hand. Manual dump before every import.
- **Migrations:** a GitHub Action applies them to production after a PR is merged.
- **Deploys:** Vercel's automatic git builds are off (Ignored Build Step `exit 0`). Production is deployed by hand on Deon's green light, shipping everything merged since the last deploy (ADR-0009).
- **Region:** functions run in `hnd1` (Tokyo), next to the Supabase project (`ap-northeast-1`); set in `vercel.json`.
- **Auth:** Supabase Auth, email OTP through custom SMTP, signups disabled; only our two emails.

## Integrations layer
All under `src/integrations/`, imported only from server code (`import 'server-only'`). Keys in Vercel env vars. Apps reach integrations through ports in their `application/` layer, so a provider swap never touches app code.

- **AI (available from Phase 1, ADR-0002):** `ai.run({ task, input })` picks a provider per task (Gemini free tier default). First use: food photo → calorie estimate (macros). Later: inbox note → suggested tags/app, TikTok/IG link → place name (pins). AI output is zod-validated, and every AI-filled value stays editable (`estimate_source`: `manual` | `ai`).
- **Our Hub assistant (`/ask`):** a chat on the hub that answers questions from the apps' data. Each app offers small read-only reads in `server/<slug>.assistant.ts` (exported from `index.ts`, listed in `src/apps/assistant-sources.ts`); a read returns trimmed JSON (no ids, paths or photos) and runs on the server as the signed-in person, so RLS decides what it sees; the AI is told who is asking, and a read that returns both people's data labels whose is whose (ADR-0013). Every app has reads: Aligner, Fitness and Macros return both people's data as `asker` and `otherPerson`; Calendar every event with a badge legend; Wedding Planner the whole shared planner; Money only the asker's own Mine and the shared Us, never the other person's Mine (ADR-0008). The full list is in `src/lib/assistant/README.md`. Per question: one AI call picks the reads it needs, the server runs only those, a second call answers from them. Logic and the AI port in `src/lib/assistant/`; the Gemini adapter, queries and actions in the route's `_server/`. Each person's chats are saved privately in `core.assistant_sessions`, `_messages` and `_runs` (ADR-0014): `/ask/[sessionId]` opens one again and `/ask/history` lists them.
- **Push (`src/integrations/push`):** sends web push with the `web-push` package and the VAPID keys; signing up phones and choosing who gets what lives in `src/lib/push` (ADR-0010).
- **Friends' apps (`src/integrations/friends`):** asks friends' own health apps for today's card and swaps keys with them. Their addresses come from other people, so Fitness checks each one first, and the client follows no redirect, waits 6 seconds at most and reads 32 KB at most (ADR-0029).
- **Exchange rates (`src/integrations/exchange-rates`):** the newest daily rates from Frankfurter (central banks' published rates; free, no key, any use allowed, read 2 Jan 2027). Only currency codes are sent. Kept on the server for the day; Money's phones keep their last ones for when there is no signal.
- **Telegram bot:** optional quick-capture into `inbox` (`source = 'telegram'`).
- **Claude's connector (`/api/mcp`, ADR-0035):** an MCP server with the tools apps list in `src/apps/mcp-tools.ts`. Claude signs in as one of us through Supabase's OAuth server (`/oauth/consent`). `gate.limit_connectors`, which the Data API runs before every request, and a storage policy hold its token to the schemas named there, `pins` for now.
- **Supabase MCP:** development only — never pointed at production with write access.
- **ComfyUI:** app inserts a `core.jobs` row → local worker polls, runs ComfyUI, uploads result, marks done.
- **n8n:** not planned. If adopted later it is a client of our own API (see Parking lot in `02-roadmap.md`).

## Agents (Phase 4)
1. Claude Code on the repo, guided by `CLAUDE.md` + `docs/04-engineering-standards.md`.
2. In-app feedback: each app's Settings has a Feedback section (`src/lib/feedback`) whose notes (app slug + screen) are listed in the hub's Feedback tab; later, a note → GitHub issue.
3. Agent picks up labelled issues → opens PR → CI → Deon approves/merges. Nothing auto-merges, and nothing deploys without Deon's green light (ADR-0009).
