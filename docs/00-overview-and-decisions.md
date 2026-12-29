# Superapp — Overview & Decisions

## What this is
A single personal "superapp" for Deon and his girlfriend: one Vercel project, one Supabase project, many small apps inside it. Each mini-app keeps its own look and feel and its own home-screen icon, but shares auth, database, storage, integrations and deployment.

Mini-apps (see `03-app-catalog.md`): LOCKD Fitness (workouts: lift + cardio), LOCKD Macros (calories), shared calendar, sleepyloops (crochet stash), travel planner, place pins (TikTok/IG saves + what we ate there), and an inbox/notes app that replaces the Telegram supergroup-with-topics. All existing apps are Next.js + Supabase.

## Docs in this Project
- `00` overview & decisions (this) · `01` architecture · `02` roadmap · `03` app catalog
- `04` engineering standards — structure, naming, code/comment style, ADRs, SOLID/Clean, testing, UI/UX, Definition of Done
- `05` porting playbook — the step-by-step for rebuilding each existing app (audit → UX relook → model → build → import → retire)
- `CLAUDE.md` — the repo-level summary for Claude Code
- `decisions/` — ADRs (0001 naming, 0002 AI timing, 0003 soft deletes, 0004 file names, 0005 Fitness data model, 0006 UI primitives, 0007 memory repositories, 0008 private rows, 0009 deploys on green light, 0010 web push, 0011 wedding invites and guests, 0012 light/dark per app, 0013 who sees whose data, 0014 private Ask history, 0015 server loads and household claim, 0016 Fitness local-first sets and rest alerts, 0017 activity burns in core, 0018 wedding guest page, 0019 wedding dinner plan)

## The problem it solves
- Supabase free tier pauses a project after ~7 days with no database activity, and allows only 2 active free projects. Apps we use rarely (travel planner, crochet stash) go dark and need manual restores.
- Many small repos/deploys = many things to maintain, each built a different way.
- Narrow single-purpose tools (Telegram topics, the food diary) barely got opened.

One project fixes the first; the shared standards fix the second; folding narrow uses into broader apps (inbox, pins) fixes the third. A daily heartbeat cron covers quiet weeks.

## Trade-offs we accept
- **Shared limits.** All apps share one free-tier quota: 500 MB Postgres, 1 GB file storage, 5 GB egress. Photos (crochet, inbox, pins, macros) are the main risk → compress on upload; move images to Cloudflare R2 (10 GB free) if storage gets tight. Soft-deleted rows and their files still count until a retention job exists.
- **No automatic backups on free tier.** We run our own weekly encrypted database dump (GitHub Action) from day one.
- **Coupled deploys.** A broken build breaks every app. Mitigated by CI on every PR, and by deploying production only when Deon says so (ADR-0009), so one deploy can be checked and rolled back as a whole.
- **Slower ports.** Every app is rebuilt to the standards with a UX relook, not copied. Slower per app, but every app ends up the same shape and easier to change.

## Decisions

| Question | Decision |
|---|---|
| One repo or many? | **One Next.js app, one repo**, mini-apps as folders + route groups. No Turborepo/multi-deploy. |
| Port or rebuild existing apps? | **Rebuild to the standards** (`04`) following the playbook (`05`): reuse data and lessons, redo structure and UI/UX. |
| Code architecture | Lightweight Clean Architecture per app: `domain → application (use cases + ports) → infrastructure → server → ui`, SOLID applied pragmatically, scaffolded by `pnpm new-app`. |
| Testing | Vitest (domain + use cases required), pgTAP for RLS (required), Testing Library for interactive UI, one Playwright smoke per app. |
| Decision records | ADRs in `docs/decisions/` for costly-to-reverse choices; big ones indexed in this table. |
| Own styling per app? | Yes, on top of a shared design system: shared tokens + primitives, per-app theme tokens scoped by `data-app="<slug>"`, optional per-app font. In Glass, apps share one surface and backdrop and keep their own accents, charts and fonts (ADR-0026). |
| Own home-screen icon per app? | **Yes.** Each mini-app ships its own web app manifest (own name, icon, `start_url`, `scope`) so it installs as a separate icon that opens straight into that app. The shell is also installable. |
| Home screen look? | **Design A (Soft tiles) on phones, L (Desktop) from 1024 px**; dark mode borrows B's colours. The hub is called "Our Hub". All 12 options are kept in `docs/design/our-hub/`. |
| Ownership / privacy? | **Everything belongs to the household**, except rows made private with `owner_id` where an app needs it, like Money's Mine (ADR-0008, accepted). |
| Database separation? | **One Postgres schema per app** + a `core` schema for shared things. |
| Login method? | **Email OTP code** (6 digits) — magic links open in the browser, not the installed app. Needs custom SMTP: the built-in sender only reaches Supabase team members and cannot send a code on new free projects. |
| LOCKD: one app or two? | **Two:** `fitness` (workouts) and `macros` (calories). Shared LOCKD brand family, separate data. |
| Naming: slugs, files, DB objects? | **App-prefixed (ADR-0001, accepted); typed file names (ADR-0004, accepted).** Slugs `fitness` / `macros`; schema `fitness`; buckets `fitness-photos`; files `<slug>-<name>.<type>.ts(x)` and `<slug>.<role>.ts`. All lowercase (Postgres folds unquoted names). Apps stay in `src/apps/<slug>/`, not a `LOCKD/` group folder. |
| Cardio? | **A workout kind inside `fitness`** (`lift` \| `cardio`), not its own app. Data model written up as ADR-0005 at port time. |
| AI timing | **`ai` helper built first in Phase 1, right after the Phase 0 exit test (ADR-0002, accepted).** First use: food photo → calories in Macros. Telegram bot, MCP and ComfyUI stay in Phase 3. |
| Deletes | **Soft, on every table except `core.heartbeat` (ADR-0003, accepted).** `is_deleted`, `deleted_at`, `deleted_by`; repositories filter; `DELETE` revoked from `authenticated`. |
| Workflow automation (n8n)? | **Not now.** Parked. If adopted later: local host only, a client of our own `/api/*` or `/api/mcp`, never touching Supabase directly; needs an ADR. |
| Database changes to production? | **A GitHub Action applies migrations after a PR is merged.** Supabase secrets live in GitHub. |
| Repo public or private? | **Public since 2026-12-13**, so GitHub Actions on standard runners are free. Secrets stay in env vars and GitHub/Vercel secrets, never in the code. |
| Deploys to production? | **Only on Deon's green light, all merged work in one go (ADR-0009, accepted).** Vercel's automatic git builds are off; PRs merge whenever CI passes. |
| Hub home? | **A grid of widgets each app exports, in Classic or Glass, saved per person and per screen (ADR-0025, accepted).** |
| Food diary? | **Folded into `pins`** as visits + dishes with a verdict (again / avoid / ok). |
| Telegram replacement? | **One tagged inbox** for quick capture; trip topics → `travel`, "foodtotry" → `pins`. |
| Telegram history? | **Backfill later (Phase 2).** Export now; tables carry `source` / `source_ref` from their first migration so the later import can't clash. |
| Wireframes? | **Shell, inbox, and every ported app** (as part of its UX relook, playbook step 2), as Design artifacts linked from each app's README. |
| Agents now? | **Not yet** — Phase 4. Claude Code + `CLAUDE.md` + PR review with CI. |
| Second brain in here? | **Later.** Keep the existing wiki artifact; revisit after Phase 3. |
| AI / MCP / ComfyUI? | One server-only `integrations/` layer. AI behind a provider-agnostic helper (Gemini free tier first; available from Phase 1). MCP, Telegram bot and ComfyUI (job queue + local worker) in Phase 3. |
| Where docs live? | Project docs are canonical until the repo exists; then repo `docs/` is canonical and Project copies are refreshed after each merge that changes them. |
| Where Claude tools live? | Build in **Claude Code**; plan, draft docs/ADRs and wireframe in this **Project**. Account-wide (claude.ai): Context7 + Vercel connectors, Design plugin. Repo-scoped (committed `.mcp.json` + `.claude/settings.json`): Supabase MCP on the **local stack only**, Playwright MCP, frontend-design, code-review, Security Guidance. No account-level Supabase connector (it would reach production). |

## Guiding rules
1. Ship the shell + two apps before adding any integration, **except `ai`** (ADR-0002).
2. Every new idea goes into `02-roadmap.md` → "Parking lot" first.
3. Each mini-app must be deletable by removing its folder, its schema and its registry line.
4. Secrets never touch the client or the database in plaintext.
5. If a standard gets in the way, change the standard (with an ADR), not one app.

## Open questions
- Is the current LOCKD one Supabase project with both workouts and calories?
- Rough data size per existing app?
- Custom domain?
- Gemini free tier: are inputs used to improve Google products, and are food photos acceptable? Check current terms before the Macros AI feature ships.
