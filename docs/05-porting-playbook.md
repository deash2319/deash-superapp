# Porting Playbook

Every existing app is **rebuilt, not copied**: we reuse its data and lessons, then redesign the structure (per `04-engineering-standards.md`) and the UI/UX. Work through the steps in order; each step has an output. Use one Claude chat per app port in this Project.

## Step 1 — Audit the old app (output: "Current state" in the app README)
- Screenshots of every screen; link the old repo + Supabase project.
- Row counts per table; note messy data (nulls, duplicates, free-text that should be structured).
- **Ask both users (5 minutes each):** what do you open it for? what's annoying? what do you never use? what's missing?
- List what to **keep / change / drop**.

## Step 2 — UX relook (output: top tasks + flows + wireframes)
- **Top tasks:** the 1–3 things the app is opened for, ranked. The home screen is built around task #1.
- **Flows:** for each top task, the steps from tapping the icon to done. Target ≤ 2 taps to start task #1.
- **Wireframes:** low-fi key screens as a Design artifact, linked from the app README. Include empty, loading and error states for the main screen.
- **Look & feel:** accent, font, icon, vibe; how it sits in its brand family (e.g. LOCKD Lift / Fuel).
- Review the wireframes together before any code.

## Step 3 — Model & decide (output: domain model + ADRs)
- Entities, value objects and rules in words, then as `domain/` types + zod schemas.
- Data model: tables + columns (+ `source`/`source_ref` where imports will land). Map every old column to a new one or to "dropped".
- Write ADRs for real choices (splitting an app, reshaping data, new dependency).

## Step 4 — Scaffold & migrate (output: skeleton + schema + RLS tests)
- `pnpm new-app <slug>`.
- Migration(s) for the schema, RLS policies, indexes. pgTAP tests for RLS and the source key.
- Regenerate types.

## Step 5 — Build inside-out (output: working app on sample data, CI green)
1. Domain + tests.
2. Use cases + ports + tests with fakes.
3. Memory repositories and sample data held in the browser (`<slug>.mocks.ts`, ADR-0007), so the screens run before any real data; later, Supabase repositories + mappers; `<slug>.container.ts`; server actions/queries.
4. UI: shared primitives first, app components, screens; all states. A bottom tab bar for the main screens, shaped like Aligner Tracker's; Settings carries the shared Feedback section.
5. Manifest + icons; install on both phones once Deon has green-lit a deploy (ADR-0009).
6. A colocated test for every function, hook, component and screen (standards §8); Playwright smoke for task #1.

## Step 6 — Import (output: data in the new app)
- `scripts/import/<slug>.ts` from the old project (and Telegram, when backfilling).
- Dry run on production-shaped data → review counts → manual `pg_dump` → real run → spot-check → re-run to prove idempotency (0 new rows).

## Step 7 — Switch over & retire
- Use the new app for ~2 weeks while the old one stays read-only.
- Fix what hurts; then do a final export of the old project, pause/delete it, and archive its repo.
- Tick the Definition of Done (`04-engineering-standards.md` §10) and update `02-roadmap.md` + `03-app-catalog.md`.

## Retro (5 minutes)
What slowed us down, and does a rule in `04-engineering-standards.md` or the scaffold template need changing? Update them so the next port is faster.
- Promote each `LESSONS.md` entry into `04-engineering-standards.md`, `CLAUDE.md` or `templates/app/`, then delete it.
- At a phase end: archive `PROGRESS.md` to `docs/progress/phase-N.md` (leave a 5-line phase summary), rewrite `TODO.md` for the next phase, prune the Parking lot.
