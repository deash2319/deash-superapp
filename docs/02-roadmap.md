# Roadmap

Status keys: ⬜ not started · 🟨 in progress · ✅ done

## Phase 0 — Foundations (the shell)
- 🟨 Create repo, Next.js + TS + Tailwind + shadcn, Prettier/ESLint (incl. boundaries rule), `CLAUDE.md`, `docs/` with 00–05 and ADR-0001…0003, Claude tooling (`.mcp.json` with local Supabase + Playwright; `.claude/settings.json` with plugins + allowed commands)
- 🟨 Test tooling: Vitest, Testing Library, Playwright, `supabase test db` (pgTAP); CI runs all of them
- 🟨 New Supabase project (project created, paused; migration written, not yet applied); `core` schema + household RLS helper + RLS tests; soft-delete columns on every table, `DELETE` revoked from `authenticated`, pgTAP checks (ADR-0003); disable public signups
- 🟨 Auth with email OTP for our two accounts; household seeded
- 🟨 **Design system foundations:** tokens (spacing, radius, type, motion), primitives (button, input, sheet, list row, empty/error/loading states, toast), dark mode — as a Design System artifact + code
- 🟨 Shell wireframe (Design artifact): directory, app frame/nav, settings, integrations page
- 🟨 Directory page from `registry.ts`; per-app `data-app` theming working with a dummy app
- 🟨 **App scaffold:** `templates/app/` + `pnpm new-app <slug>` (folders, slug-prefixed file names, manifest, theme, README template, first migration with RLS + soft-delete columns, one passing test)
- 🟨 Per-app manifests + icons; test installing two separate icons on both phones (iOS + Android) and signing in on each
- 🟨 Heartbeat cron + `CRON_SECRET`
- 🟨 Weekly backup GitHub Action + one test restore (restore proven in CI; not yet on real data)
- 🟨 GitHub Action applies migrations to the Supabase project after merge
- 🟨 Vercel preview deploys on PRs; Playwright smoke against previews
- ⬜ Export the Telegram group (JSON + photos) and store the zip safely

**Exit test:** `pnpm new-app demo` produces an app that passes CI, installs as its own icon on both phones, and opens straight into it after sign-in.

## Phase 1 — AI helper + pilots (each app via `05-porting-playbook.md`)
- ⬜ **`ai` helper + Gemini key** (`src/integrations/ai`, zod-validated output, per-task provider, rate-limit guard); first use: food photo → calories in Macros (ADR-0002). Check Gemini free-tier terms first.
- ⬜ Pilot A (daily): LOCKD Macros (calories) — the first AI consumer
- ⬜ Pilot B (rare): travel planner
- ⬜ Inbox (new, small): tagged notes + photos; replaces Telegram day-to-day
- ⬜ Retro after the pilots: update standards + scaffold before porting the rest

## Phase 2 — Port the rest (playbook each)
- ⬜ LOCKD Fitness (lift + cardio workout kinds; ADR-0005 at the model step)
- 🟨 Calendar: ported on sample data (schema live in Supabase, agenda/week/month screens, quick add, bottom bar, Settings with Feedback, unit tests for every file). Left: real data migration, then the AI quick add once its plan is approved
- ⬜ sleepyloops
- ⬜ Pins, including visits/dishes (food diary) and links to trips
- ⬜ **Telegram backfill:** dry run → review counts → import into inbox / travel / pins / calendar

## Phase 3 — Integrations
- ⬜ More AI uses on the existing helper (note → tags, social link → place)
- ⬜ Telegram bot as quick-capture into inbox
- ⬜ MCP server (`/api/mcp`) with read tools first, then write tools
- ⬜ ComfyUI job queue + local worker

## Phase 4 — Agents & second brain
- ⬜ Feedback note → GitHub issue (notes are written in each app's Settings and listed in the hub's Feedback tab today)
- ⬜ Agent issue → PR flow with human approval (agents follow `CLAUDE.md` + standards; CI + DoD gate every PR)
- ⬜ Decide: second-brain/wiki on top of inbox + MCP?

## Parking lot
- Home-screen "today" feed across apps (workout done, calories left, today's events)
- Shared shopping list (could be an inbox tag first)
- Home / reno as its own app if the inbox tags outgrow it
- `/port-app` skill built from `05-porting-playbook.md` (after the Phase 1 retro)
- Sentry (error tracking) once both of us use the apps daily
- Retention job: hard-delete rows soft-deleted for more than N days, and their storage files
- Wedding app (budget, to-dos, guests), from the home screen designs
- Korea hauls app (Olive Young and Daiso), from the home screen designs
- Aligner wear-hours tracker as a mini-app, from the home screen designs
- n8n as a workflow layer: only as a client of our own API, local host only; needs an ADR and a concrete decision it would make
