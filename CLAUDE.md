@AGENTS.md

# CLAUDE.md — Superapp repo guide

Personal superapp for two users. One Next.js app on Vercel, one Supabase project, many mini-apps, each installable as its own home-screen icon.

**Read before working:** `docs/04-engineering-standards.md` (structure, naming, style, tests — the rules below are its summary), `docs/05-porting-playbook.md` when porting an app, `docs/01-architecture.md` for shell/database/integrations. Before designing or changing a screen, read docs/design/design-preferences.md, and add a line when Deon picks a design.

## Non-negotiables
- **Never use the `function` keyword.** Const arrow functions only, including components and Next pages (`const Page = () => …; export default Page`).
- Every app follows the standard folder shape: `domain/ → application/ → infrastructure/ → server/ → ui/`, with `index.ts` as its only public surface. Domain imports nothing; use cases depend on ports, not Supabase.
- Never import from another app. Share via `src/lib/` (only once two apps need it) or `core`.
- No Supabase calls outside `infrastructure/` (shell sign-in in `src/lib/auth` and `src/lib/supabase` excepted); no third-party/AI calls outside `src/integrations/` (server-only).
- Validate every boundary with zod. Expected errors return `Result`; unexpected ones throw.
- Theme only through `[data-app="<slug>"]` tokens; no hard-coded colours.
- Comments explain why. TSDoc on exported use cases/ports. Markers: `TODO(<slug>) — #issue`, `DECISION: … — ADR-00NN`, `HACK: … — remove when …`. No commented-out code.

## Naming
kebab-case files, type after a dot (ADR-0004): `<slug>-<name>.<type>` (`macros-meal-row.component.tsx`, `fitness-log-set.use-case.ts`), hooks `use-<slug>-<name>.hook.ts`, one-per-app files `<slug>.actions.ts` etc.; in-memory repositories `<slug>-<entity>.memory-repository.ts` and sample data `<slug>.mocks.ts` (ADR-0007); only `index.ts`, `README.md` and Next.js route files keep plain names · PascalCase components/types · verb-noun use cases (`logSet`) · `<Entity>Repository` ports, `Supabase<Entity>Repository` impls · snake_case, all-lowercase DB (schema = slug, buckets `<slug>-<kind>`) · `<timestamp>_<slug>_<change>.sql` migrations · `feat(<slug>): …` commits · `<slug>/<change>` branches.

## Commands
`pnpm new-app <slug>` (new app) · `pnpm test` · `pnpm test:e2e` · `pnpm test:db` (needs Docker) · `pnpm seed:household`

## Database
- Every change is a migration. Every table: `household_id`, `created_by`, timestamps, RLS via `core.is_household_member(household_id)`. Everything is household-owned, except rows made private with `owner_id` (ADR-0008, e.g. Money's Mine).
- **Soft delete only:** every table except `core.heartbeat` has `is_deleted`, `deleted_at`, `deleted_by`; repositories set them and filter `is_deleted = false` on reads; never `DELETE` (revoked from `authenticated`).
- Import-capable tables: `source` (default `'app'`) + `source_ref`, partial unique `(household_id, source, source_ref) where not is_deleted`.
- pgTAP tests for RLS and soft delete on every new table. Regenerate types after migrations.
- Import scripts in `scripts/import/`: idempotent, dry-run first, never in the browser, never resurrect soft-deleted rows. Manual `pg_dump` before any production import.

## AI
- `ai` helper lives in `src/integrations/ai` (server-only, provider-swappable, Gemini free tier first). Use cases reach it through a port in `application/<slug>.ports.ts`; test with a fake.
- AI output is zod-validated; AI-filled values are always editable and marked (`estimate_source`).
- Our Hub Ask reads every app through read-only reads in `server/<slug>.assistant.ts`, exported from the app's `index.ts` and listed in `src/apps/assistant-sources.ts` (a test checks all seven are listed). Who sees whose data is ADR-0013: Money gives only the asker's own Mine plus Us, never the other person's Mine. Each app's README has an "Our Hub Ask" section; the full list is in `src/lib/assistant/README.md`.

## Claude's connector
Claude reaches the superapp at `/api/mcp`, signed in as one of us, with the tools in `src/apps/mcp-tools.ts` (ADR-0035). An app exports `<slug>Tools` from `index.ts`, built in `server/<slug>.tools.ts`. No tool deletes. The database lets a connector's token reach only the schemas named in `gate.limit_connectors`. How to add a tool: `src/lib/connector/README.md`.

## Hub widgets
The hub's home is a grid of widgets (ADR-0025). An app exports `<slug>Widgets` from `index.ts`, listed in `src/apps/widget-sources.ts`; each is `ui/widgets/<slug>-<name>.widget.tsx`, reads as the signed-in person, and uses only `--hub-*` tokens so it works in Classic and Glass. How to add one: `src/lib/hub-widgets/README.md`; the look and arrangement: `src/lib/hub-prefs/README.md`; moods: `src/lib/moods/README.md`.

## Tests
Every function, hook, component and screen gets a colocated `<file>.test.ts(x)` next to it in `src/apps/<slug>/` (standards §8): Vitest for domain, use cases with in-memory fakes, memory repositories, mocks and the container; Testing Library for hooks, components and screens; pgTAP for RLS; one Playwright smoke per app. Only type-only files, `index.ts` and the theme are exempt. CI must be green before review.

## Claude tooling
- Supabase MCP → local stack only (`.mcp.json`); never a hosted or production connection.
- Check library docs with Context7 before adding or using a dependency; prefer an existing open-source library over building from scratch (new dependency = ADR).
- Prefer the `gh` / `vercel` / `supabase` CLIs over MCP where both work.
- Tool config is committed (`.mcp.json`, `.claude/settings.json`); secrets in it use `${VAR}` expansion, never literal values.

## Decisions
Real, costly-to-reverse choices get an ADR in `docs/decisions/` (status `proposed` in the PR; Deon accepts). If a standard gets in the way, propose changing the standard — don't quietly break it. Current ADRs: 0001 naming, 0002 AI timing, 0003 soft deletes, 0004 file names, 0005 Fitness data model (proposed), 0006 UI primitives (proposed), 0007 memory repositories (proposed), 0008 private rows, 0009 deploys on green light, 0010 web push, 0011 wedding invites and guests, 0012 light/dark per app, 0013 who sees whose data (proposed), 0014 private Ask history (proposed), 0015 server loads + household claim (proposed), 0016 Fitness local-first sets and rest alerts (proposed), 0017 activity burns in core (proposed), 0018 wedding guest page, 0019 wedding dinner plan, 0020 church and dinner answered apart, dinner waitlist (proposed), 0021 desktop layouts, 0022 percentage splits (proposed), 0023 Money's cards shared, changed only by their holder (proposed), 0024 money to collect from friends (proposed), 0025 hub home made of widgets, in a style each person picks, 0026 Glass in every app, 0027 Calendar on a laptop (proposed), 0028 Health reads two apps (proposed), 0029 friends' apps read a card through one public route (proposed), 0031 money: saved friends and their payments (proposed), 0032 Nook's own libraries (proposed), 0033 money: shared bills sorted in the background (proposed), 0034 where Places gets addresses and map data (proposed), 0035 Claude connects as the person, with a short list of tools (proposed).

## Task tracking
- **"The docs"** (Deon, 21–22 Dec): when Deon says "edit the docs" or "update the docs", update all of these: `TODO.md`; `PROGRESS.md`; the Parking lot in `docs/02-roadmap.md` (the backlog; there is no BACKLOG file); this file (the ADR list and app names); the status line of any ADR he has accepted; and the `README.md` of every app the change touches.
- `TODO.md` — next actions for the **current phase only**, grouped by owner. ≤ ~30 lines. Done items are deleted (git remembers) and mentioned in PROGRESS.
- `PROGRESS.md` — session log, newest entry on top, ≤ 6 lines per entry, last ~10 entries kept. Older entries move to `docs/progress/phase-N.md` at phase end.
- `LESSONS.md` — one line each: trigger → rule → why. ≤ ~20 entries. Entries are promoted into `docs/04-engineering-standards.md`, this file, or `templates/app/`, then deleted.
- No `BACKLOG.md`: new ideas go to the Parking lot in `docs/02-roadmap.md`, never TODO.
- Start of session: read the top of `PROGRESS.md` and `TODO.md`. End of session: add a dated PROGRESS entry, update TODO, add to LESSONS only for real surprises.
- If a file is over its budget, prune before adding.

## Workflow
- Branch → PR → CI green → Deon approves → merge. Nothing auto-merges.
- **Never deploy to production yourself.** Vercel's automatic builds are off; production deploys only on Deon's green light, all merged work in one go (ADR-0009). A skipped or failed Vercel status on a PR is expected.
- Test locally, then push once per task: the pre-push hook runs typecheck, lint, format and unit tests (standards §8, "Keeping CI cheap").
- One app or one shell concern per PR. Destructive migrations called out in the PR description.
- Update the app's `README.md` in the same PR as the change. Check the Definition of Done (standards §10).
- Secrets only in env vars — never committed, never in tables, never sent to the client.
- After merging a PR that changes `docs/`, refresh the matching doc in the claude.ai Project.
