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
- 🟨 Hub home: a grid of widgets each app provides (links, numbers, graphs, utilities); each person sets the style (Classic or Glass) and arrangement separately for laptop and phone (ADR-0025)
- 🟨 Glass in every app: the style picked on the hub stays on in all six apps, on laptop and phone (ADR-0026)
- 🟨 Per-app manifests + icons; test installing two separate icons on both phones (iOS + Android) and signing in on each
- 🟨 Heartbeat cron + `CRON_SECRET`
- 🟨 Weekly backup GitHub Action + one test restore (restore proven in CI; not yet on real data)
- 🟨 GitHub Action applies migrations to the Supabase project after merge
- ✅ Deploys: Vercel's automatic builds are off; production deploys on Deon's green light, all merged work in one go (ADR-0009). Previews and the preview smoke are off with them
- ⬜ Export the Telegram group (JSON + photos) and store the zip safely

**Exit test:** `pnpm new-app demo` produces an app that passes CI, installs as its own icon on both phones, and opens straight into it after sign-in.

## Phase 1 — AI helper + pilots (each app via `05-porting-playbook.md`)
- ✅ **`ai` helper + Gemini key** (`src/integrations/ai`: `generateObject` with zod-checked output and `generateText`, a second model when the first is rate limited, a per-task guard; `GEMINI_API_KEY` set in Vercel) (ADR-0002)
- 🟨 Pilot A (daily): Macros (calories), built new from Deon's design: schema merged, Today/Week/Settings read and write Supabase through server actions, meal estimate from a photo or a few words with Gemini. Left: try it on both phones after the next deploy
- 🟨 Our Hub assistant (`/ask`): a chat that answers from the apps' data with Gemini. It reads all seven apps with data (Aligner Tracker, Calendar, Fitness, Macros, Money, Nook, Wedding Planner) within ADR-0013's scope, so Money gives only the asker's own Mine plus Us. Left: try the new sources on both phones after the next deploy
- ⬜ Pilot B (rare): travel planner
- ⬜ Inbox (new, small): tagged notes + photos; replaces Telegram day-to-day
- ⬜ Retro after the pilots: update standards + scaffold before porting the rest

## Phase 2 — Port the rest (playbook each)
- 🟨 Gym (`fitness`, lift + cardio workout kinds): schema merged (ADR-0005 proposed), Today/History/Plan/Me read and write Supabase through server actions, with a bottom tab bar; AI coach for routines, form tips and calories. Phone logging being improved (30 Dec): cardio and active calories, changing finished workouts, bodyweight and effort per set, 3-rep-max progress, and a workout for today from the coach, done. No new coach features until Claude can connect to the app (Phase 3, MCP server; Deon, 31 Dec): what is there stays, bug fixes only. Gemini keeps counting meals in Macros. Left: try it on both phones after the next deploy
- 🟨 Aligner Tracker: ported on sample data (schema live in Supabase, Today/Photos/Progress/Compare/Settings, install icon, Feedback in Settings, a unit test for every file). Reads and writes Supabase (#13). Left: the real data migration
- 🟨 Money (new, from Deon's design): Mine (private, ADR-0008), Record (Us and Friends) and Scan read and write Supabase through server actions, with a bottom tab bar; receipt photos read with Gemini on Scan. Shared bills made quicker (design of 2 Jan, seven steps): instant save and the split slider, your own colours, saved friends with groups and payments, Record and Scan with settling up, small categories with icons and three views of the month, sorting in the background, and bills in other currencies, done. Left: try it on both phones after the next deploy; PDF statements
- 🟨 Wedding Planner (new, from Deon's design): Home, Guests, Seating, Expenses, Vendors and To-do read and write Supabase through server actions, with a bottom tab bar and Settings with Feedback; guests grouped by invite (ADR-0011). Left: try it on both phones after the next deploy. Next: guest page at /rsvp with per-person codes and RSVP (plan of 20 Dec, ADR-0018 proposed); planner screens for groups, categories and templates after it. Church and dinner answered apart, dinner waitlist (ADR-0020). Desktop layouts for every screen beside a shared sidebar, from 1024 px (ADR-0021).
- 🟨 Calendar: ported; reads and writes Supabase through server actions (schema live in Supabase, list/week/month screens, quick add, bottom bar, Settings with Feedback, unit tests for every file, smart add with Gemini). Old events imported (14 Dec). Guardrails built (30 Dec). Desktop List, Week and Month, clash hint, badge filter, free evenings, public holidays (ADR-0027)
- 🟨 Nook (new, from Deon and Ash's designs of 2 Jan, ahead of this order at his request): two PRs, in review. Left: add `nook` to the exposed schemas and try it with real books
- ⬜ sleepyloops
- 🟨 Places (`pins`, new, from Deon's design of 2 Jan): ten PRs, `claude/plans/2027-01-02-places-build.md` in the Project. Left: merge, set up the connector, try it with real reels
- ⬜ **Telegram backfill:** dry run → review counts → import into inbox / travel / pins / calendar

## Phase 3 — Integrations
- ⬜ More AI uses on the existing helper (note → tags, social link → place)
- ⬜ Telegram bot as quick-capture into inbox
- 🟨 MCP server (`/api/mcp`), so Claude can connect to the app. Started early by Places (ADR-0035): `pins`: add and edit a place waiting for approval, log a visit; Macros and Fitness join the same route. Start with Macros and Fitness: read a day, log food, edit food, log a workout, edit a workout; then save a routine. It goes through the app's own actions, so checks and shared calories stay right, and replaces direct database edits from Claude chats. Afterwards decide whether to keep, shrink or remove the Gemini coach in Fitness
- ⬜ ComfyUI job queue + local worker

## Phase 4 — Agents & second brain
- ⬜ Feedback note → GitHub issue (notes are written in each app's Settings and listed in the hub's Feedback tab today)
- ⬜ Agent issue → PR flow with human approval (agents follow `CLAUDE.md` + standards; CI + DoD gate every PR)
- ⬜ Decide: second-brain/wiki on top of inbox + MCP?

## Parking lot
- Nook: a hub widget with both current books; scan a barcode; read a quote from a photo of the page; remind me to read
- Feedback: phone notification when someone replies or a fix is ready to test; unread dot on notes with new remarks; Claude's remark posted by itself when a PR merges
- Friend Card, if wanted later (the brief's own list): a cheer, a week view, and Claude answering "did my friends train today?"
- Wedding: send invite messages automatically (WhatsApp Business API or Telegram bot), Phase 3; one-tap drafts for now
- Wedding guest page: wish list, and wishes and advice box (closer to the day)
- Hub widgets: water, calorie adder, aligner hours, shared bills, spending, month calendar, next card bill (needs statement dates in Money); own photo as a backdrop
- Fitness: edit an exercise after adding it (name, body areas). Until then the coach skips your own exercises with no body areas while an injury is recorded
- 🟨 Health on a laptop, over Macros and Fitness (ADR-0028): six PRs, in review. Left: try it on real data after the deploy
- Desktop views for Money: design and plan (handover of 30 Dec)
- Shared shopping list (could be an inbox tag first)
- Home / reno as its own app if the inbox tags outgrow it
- `/port-app` skill built from `05-porting-playbook.md` (after the Phase 1 retro)
- Sentry (error tracking) once both of us use the apps daily
- Retention job: hard-delete rows soft-deleted for more than N days, and their storage files
- Korea hauls app (Olive Young and Daiso), from the home screen designs
- n8n as a workflow layer: only as a client of our own API, local host only; needs an ADR and a concrete decision it would make
- Aligner: phone reminder on the day a tray is due to change; photo-day marks on the calendar; a timelapse of the weekly front photos. Design of 22 Dec
