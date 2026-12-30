# Engineering Standards

Applies to every mini-app and the shell. When a port or new app is built, it must follow this doc. If a rule gets in the way, change the rule here (with an ADR), not in one app.

Principle: **clean enough to add or delete features easily, not so layered that a two-person app drowns in boilerplate.** If a layer would only pass data through, skip it and note why.

---

## 1. Per-app folder structure

Every app has the same shape. Routes stay thin; the app folder holds everything else.

```
src/apps/<slug>/
  README.md                  # the app spec: purpose, top tasks, screens, data model, links to ADRs + wireframes
  <slug>.manifest.ts         # slug, name, description, icon, theme, integrations, status
  index.ts                   # the app's public surface — the ONLY file other code (shell, routes) may import
  domain/                    # pure TypeScript. No React, no Supabase, no Next.
    <slug>-<entity>.entity.ts  # types + zod schema + pure rules (fitness-workout-set.entity.ts)
    <slug>.constants.ts      #   enums/option lists (verdicts, units, tags, workout kinds) in one place
  application/               # use cases: what the app can DO
    <slug>-<entity>.repository.ts  # repository interface for one entity
    <slug>.ports.ts          #   other interfaces the use cases depend on (e.g. AI)
    <slug>-<verb>-<noun>.use-case.ts  # one per file (fitness-log-set.use-case.ts)
    <slug>-<entity>.memory-repository.ts  # in-memory version: test fake and mock-data store (ADR-0007)
  infrastructure/            # talks to the outside world
    <slug>-<entity>.supabase-repository.ts   # implements a repository
    <slug>.mappers.ts        #   db row (snake_case) <-> domain (camelCase)
    <slug>.mocks.ts          #   sample data the app runs on before Supabase is wired (ADR-0007)
  server/
    <slug>.container.ts      #   composition root: builds repositories, injects them into use cases
    <slug>.actions.ts        #   server actions, for changes only: validate input -> call use case -> return the updated data
    <slug>.queries.ts        #   load<Slug>Start(): the first screen's data, read in the layout (ADR-0015)
  ui/
    screens/                 #   one per route (macros-today.screen.tsx), composes components, receives data as props
    components/              #   presentational, small, one job each (macros-meal-row.component.tsx)
    widgets/                 #   what the hub home can show (macros-week.widget.tsx), exported from index.ts (ADR-0025)
    hooks/                   #   client-side state/interaction only; use-fitness-rest-timer.hook.ts
  <slug>.theme.css           # [data-app="<slug>"] tokens

src/app/(apps)/<slug>/       # Next routes: layout.tsx, page.tsx, [id]/page.tsx — thin, import from '@/apps/<slug>'
supabase/migrations/         # <timestamp>_<slug>_<change>.sql
supabase/tests/<slug>/       # RLS + constraint tests (pgTAP)
scripts/import/<slug>.ts     # import from the old app / Telegram
```

**File names (ADR-0004):** every app file says which app it belongs to and what it is: `<slug>-<name>.<type>.ts(x)` with type `entity`, `use-case`, `repository`, `memory-repository`, `supabase-repository`, `screen`, `component` or `widget`; hooks are `use-<slug>-<name>.hook.ts`; one-per-app files are `<slug>.actions.ts`, `.queries.ts`, `.container.ts`, `.ports.ts`, `.mappers.ts`, `.mocks.ts`, `.constants.ts`, `.manifest.ts`, `.theme.css`. Only `index.ts`, `README.md` and the Next.js route files keep plain names.

**Dependency rule (Clean Architecture):** `ui → server → application → domain`, and `infrastructure → application/domain`. Domain imports nothing. Application imports only domain + its own ports. Nothing imports `ui` except routes. Enforce with an ESLint boundaries rule (`eslint-plugin-boundaries`).

**Scaffold, don't copy-paste:** `pnpm new-app <slug>` generates this skeleton from `templates/app/` (manifest, theme, empty layers, routes, README, first migration with RLS and soft delete plus its pgTAP test, one passing test) and adds the registry line and the theme line in `src/apps/themes.css`. Slugs are lower-case letters and digits only. Deleting an app = delete its folder, its route folder, its migrations' schema (via a drop migration), its registry line, its line in `themes.css`.

---

## 2. Naming conventions

| Thing | Convention | Example |
|---|---|---|
| Files & folders | kebab-case; type after a dot | `macros-meal-row.component.tsx` |
| App files | `<slug>-<name>.<type>` or `<slug>.<role>` (see §1) | `fitness-log-set.use-case.ts`, `macros.actions.ts` |
| React components | PascalCase, file named in kebab-case | `macros-meal-row.component.tsx` → `MealRow` |
| Hooks | `use` + PascalCase export; file `use-<slug>-<name>.hook.ts` in `ui/hooks/` | `use-fitness-rest-timer.hook.ts` → `useRestTimer` |
| Use cases | verb + noun, camelCase | `logSet`, `markDishVerdict` |
| Ports / repositories | `<Entity>Repository` interface; `Supabase<Entity>Repository` impl | `WorkoutRepository` |
| Types | PascalCase, no `I` prefix | `WorkoutSet`, `Place` |
| Zod schemas | camelCase + `Schema` | `workoutSetSchema` |
| Booleans | `is` / `has` / `can` / `should` | `isArchived`, `hasVisits`, `isDeleted` |
| Constants | `SCREAMING_SNAKE` only for true constants; option lists as `as const` arrays | `DISH_VERDICTS`, `WORKOUT_KINDS` |
| DB schemas/tables/columns | snake_case, all lowercase, tables plural; schema name = app slug | `pins.visits.visited_on`, `fitness.workouts` |
| Storage buckets | `<slug>-<kind>` | `fitness-photos`, `macros-photos` |
| Migrations | `<timestamp>_<slug>_<change>.sql` | `20261001_pins_add_dishes.sql` |
| Branches | `<slug>/<short-change>` or `shell/<change>` | `pins/dish-verdicts` |
| Commits / PR titles | Conventional Commits with app scope | `feat(pins): add dish verdicts` |
| Env vars | SCREAMING_SNAKE, prefixed by integration | `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN` |

---

## 3. Code style

- **No `function` keyword. Ever.** Const arrow functions for everything. Next.js files that need a default export use `const Page = async () => { … }; export default Page`.
- Named exports everywhere else. No barrel files except the app's `index.ts`.
- TypeScript strict; `noUncheckedIndexedAccess` on. No `any`; if unavoidable, `// any: <reason>`.
- Validate at every boundary with zod: server action input, route handler input, rows coming back from imports, AI output.
- **Errors:** expected failures (validation, not found, duplicate) are returned as `Result<T, AppError>` from use cases; unexpected failures throw and hit the error boundary. UI never shows raw error messages.
- Functions do one thing; if a name needs "and", split it. Aim for files under ~200 lines, components under ~100.
- No magic strings/numbers: option lists live in `domain/<slug>.constants.ts`; UI copy for an app lives next to its screen.
- Server-first: server components by default; `'use client'` only on leaf components that need interactivity.
- No Supabase client calls outside `infrastructure/`. No `fetch` to AI/third parties outside `src/integrations/`.
- Formatting by Prettier, linting by ESLint; CI fails on either. No debates about style in PRs.

## 4. Comment style

- Comments explain **why**, not what. If a comment explains what, rename things instead.
- TSDoc (`/** … */`) on every exported use case, port, and shared `lib/` helper: one-line summary, `@param`/`@returns` only when not obvious, `@example` for non-trivial ones.
- Markers (grep-able, one format):
  - `// TODO(<slug>): <what> — #<issue>` (always link an issue)
  - `// DECISION: <one line> — ADR-00NN`
  - `// HACK: <why> — remove when <condition>`
- No commented-out code; git remembers.
- Each app's `README.md` is the high-level comment for the app; keep it current in the same PR as the change.

## 5. Decision-making process

Lightweight ADRs (Architecture Decision Records) in `docs/decisions/NNNN-<title>.md`.

**Write an ADR when:** choosing between real alternatives that are costly to reverse — data model shape, splitting/merging apps, adding a dependency or integration, breaking a rule in this doc. Not for naming a variable.

```
# ADR-00NN: <title>
Date · Status: proposed | accepted | superseded by ADR-00MM
Context: what problem, what constraints (1–3 sentences)
Options: A / B / (C) — one line of pros/cons each
Decision: which, and the main reason
Consequences: what gets easier, what gets harder, what we'll watch
```

Flow: Claude (or Deon) drafts as `proposed` in the PR → Deon accepts or edits → `accepted` merges with the code. The Project doc `00-overview-and-decisions.md` keeps the one-line index of big decisions.

## 6. Flexible by design (easy to add, easy to delete)

- **Registry-driven shell:** the directory, manifests, MCP tools and "today" widgets are built by iterating app manifests. Adding an app never edits shell code beyond its registry line and its theme line in `src/apps/themes.css` (`pnpm new-app` writes both).
- **Open for extension:** new options (a new verdict, tag, workout kind, unit) are data or a constant-list entry, not new branches in `if/switch` spread across files. Prefer lookup maps and small strategy objects keyed by type.
- **No cross-app imports.** Apps talk through ids + slugs and `core`; a deleted app leaves no broken imports.
- **Shared code earns its place:** move something into `src/lib/` only when a second app needs it (rule of two), and give it a test when it moves.
- **Feature flags:** `manifest.status` (`active` | `beta` | `archived`) hide, don't delete, until a feature is proven. A per-feature flag field gets added to `AppManifest` when the first app needs one.
- **Schema changes are additive first:** add column → backfill → switch code → drop old column in a later migration.
- **Deletes are soft (ADR-0003):** repositories set `is_deleted` (+ `deleted_at`, `deleted_by`), never `DELETE`; reads filter `is_deleted = false`; `DELETE` is revoked from `authenticated`; unique keys are partial indexes `where not is_deleted`.

## 7. SOLID, applied here

- **S** — one use case per file; components with one job; mappers separate from repositories.
- **O** — option lists and strategy maps (§6) instead of editing conditionals.
- **L** — any repository implementation (Supabase, in-memory fake) can replace another without use-case changes; tests prove it.
- **I** — small ports per entity (`PlaceRepository`, `VisitRepository`), not one giant `PinsRepository`.
- **D** — use cases depend on ports; `server/<slug>.container.ts` injects the real implementations. This is what makes use cases testable without a database.

## 8. Testing

Tests colocated as `<file>.test.ts(x)`, next to the file they test inside `src/apps/<slug>/` (not `src/app/`, which only holds routes). Every function, hook and component an app exports gets a test, so a change that breaks one fails CI instead of needing a manual check. Files that only declare types (ports, repository types), `index.ts` and the theme are the exceptions. Tooling: **Vitest** (unit/integration), **Testing Library** (components), **pgTAP via `supabase test db`** (RLS and constraints), **Playwright** (smoke).

| Layer | What to test | Required? |
|---|---|---|
| Domain | every rule and zod schema, edge cases | **Yes** — aim ≥ 90% |
| Application | each use case with in-memory fake repositories: happy path + each expected error | **Yes** |
| Database | RLS: a member can CRUD their household's rows; a non-member sees nothing; unique `(household_id, source, source_ref)` holds; authenticated `DELETE` is denied; a soft-deleted row is hidden from the default read; the partial unique index allows re-creating after a soft delete | **Yes**, per table |
| Memory repositories | reads skip soft-deleted rows; save adds or replaces; delete only sets the flag | **Yes** |
| Infrastructure | mock data holds the shape the screens rely on; mappers round-trip; repository against local Supabase for tricky queries | **Yes** for mocks and mappers |
| Server | the container wires every use case to the same repositories | **Yes** |
| UI hooks | what the hook returns and when it changes | **Yes** |
| UI components and screens | what the wearer sees and what each control does: behaviour, not markup | **Yes**, every component and screen |
| E2E smoke | one Playwright flow per app: sign in → open app → do the top task → see result | **Yes**, one per app |
| Import scripts | dry-run on a fixture file produces expected counts; re-run creates zero new rows (and does not resurrect soft-deleted rows) | **Yes** |

CI on every PR: typecheck, lint, format, unit/integration, build; RLS tests and the seed script on a local Supabase; end-to-end sign-in against a stand-in server; a generated app (`pnpm new-app demo`) passing all checks; a backup restore. Vercel previews are off (ADR-0009), so the Playwright smoke against a preview does not run; the e2e job covers sign-in.

Keeping CI cheap (each full run is about 13 minutes of GitHub Actions time):
- **Test locally, push once per task.** The pre-push hook (`.githooks/pre-push`, turned on by `pnpm install`) runs typecheck, lint, format and unit tests before every push. Run `pnpm test:db` and `pnpm test:e2e` yourself when the change touches them. Push when the task's work is done, not after every commit.
- **Tests that call git** pass `env: withoutGitEnv()` (`scripts/ci-changes.ts`) and work in a temporary folder. The hook clears git's repo variables too; without that, a push from a second worktree sent a test's commits to the real branch.
- **A newer push cancels the older run** on the same PR (`concurrency` in `ci.yml`). Runs on `main` are never cancelled, and migrations stay serial in `migrate.yml`.
- **Slow checks only when they matter.** The generated-app and backup-restore jobs run only when their files change (`scripts/ci-changes.ts` lists them); on `main` a new migration also re-runs the restore. A skipped job counts as passed.
- **Few tasks at once.** Several tasks pushing at the same time is what used up the minutes on 2026-12-13.
- **The repo is public** (since 2026-12-13), so GitHub's standard runners cost nothing; these rules still keep checks quick. Never commit a secret: anyone can read the code and its history.

Every hub widget is tested in four combinations: Classic and Glass, each on laptop and phone.

Write the test first for domain rules and use cases (they're pure and quick to TDD); test UI after it settles.

## 9. UI/UX standards

- **Design system first:** shared tokens (spacing, radius, type scale, motion), shared primitives (page, tab bar, card, stat tile, progress bar, button, input, select, textarea, sheet, list row, empty state, toast). Apps change the theme tokens and add personality (font, accent, illustrations), not the primitives' behaviour.
- **Use them, don't copy them:** a screen sits in `AppPage`, its tabs in `AppTabBar` (the selected tab takes the app's `--app-link`), content on a surface in `Card` (`isDense` for a table or a long list). Copying their classes into an app means the next change to the look misses it.
- **Where they live:** primitives in `src/lib/ui`, tokens in `src/app/globals.css`. Type roles are `type-title`, `type-heading`, `type-caption`; spacing is Tailwind's 4px scale; motion is `--motion-fast` / `--motion-normal` with `ease-standard`.
- **One save at a time:** a button that saves goes through `useOneAtATime` (`src/lib/ui/use-one-at-a-time.hook.ts`): run the save inside `once`, and turn the button off while `isBusy`. A second tap then does nothing.
- **Today:** a screen that needs the day takes it from `useToday` (`src/lib/ui/use-today.hook.ts`), not from a `new Date()` kept in state. People leave an app open for days, and it has to move on after midnight.
- **Shared data stays fresh:** an app both of us use reads again on return (`useRefreshOnReturn`, `src/lib/ui/use-refresh-on-return.hook.ts`): run every save through its `track`, so a read never undoes a change made here. A save sends what the screen showed, so nobody writes over the other unseen (`changed-meanwhile`, as in Money's `recordFriendPayment` and Calendar's `saveEvent`).
- **Nothing typed is dropped unasked:** a form that can be closed asks first with `UnsavedChanges` (`src/lib/ui/unsaved-changes.tsx`), and doesn't ask when nothing differs.
- **Theming contract:** under `[data-app="<slug>"]` an app may override the colour tokens (`--background` … `--ring`, `--overlay`), `--radius` and the font. Primitives never contain literal colours (a test checks this). Override both light and dark values, each as one `light-dark(light, dark)` pair (ADR-0012), including `--app-tile` (the hub tile's fill in light, its icon chip in dark). The person's choice of light, dark or match phone is applied through `color-scheme`, picked with the sun and moon pill `AppTheme` puts at the top right; set `--theme-pill-track` (darker than the page in light, lighter in dark), add `var(--theme-pill-room,0px)` to each screen header's top padding, and put `<ThemeEntry />` ("Follow my phone") in the app's Settings. The route layout wraps the app in `<AppTheme slug>`, which also keeps sheets themed; toasts use the shell theme.
- **Glass (ADR-0026):** the second look covers every app, from `src/lib/glass/glass.css` (its README says what to use when). Build screens from the shared pieces and they are in Glass already; put `GlassPanel` round loose rows, and give an app's own surface tokens a Glass value in its theme file. Never check the style in code. Check every screen in Classic and Glass, on laptop and phone, in light and dark.
- **Every mini-app:** a bottom tab bar for its main screens, shaped like Aligner Tracker's, and the shared Feedback section (`src/lib/feedback`) in its Settings, feeding the hub's Feedback tab.
- **Desktop (ADR-0021):** from 1024 px the shared sidebar shows the open app's tabs indented, from the same list as its bottom bar. An app may add desktop layouts for its own screens, with no features the phone lacks; state and actions live in one hook per screen and both layouts draw it. An app without them shows its phone layout, centred, with its bottom bar. The shared pieces are in `src/lib/ui`: `useIsDesktop` and `useMinWidth`, `DesktopPage` (title, totals, main column and panel), `SidePanel` with `useSidePanel` (an open row that asks before it drops something typed), and `toastWithUndo`. Layout never depends on Classic or Glass.
- **Mobile-first, one-handed:** primary actions in the bottom third; tap targets ≥ 44px; the app's top task reachable in ≤ 2 taps from opening the icon.
- **Every screen has all its states:** empty (with a helpful first action), loading (skeletons), error (plain words + retry), and success feedback.
- **Fast entry:** sensible defaults, remember last used values (last weight, last shop), optimistic updates.
- **Accessible basics:** semantic HTML, labels on inputs, colour contrast AA, respects reduced motion, works in dark mode.
- **Copy:** short, friendly, consistent verbs across apps ("Add", "Save", "Done").

## 10. Definition of Done (per feature / per port)

- [ ] Follows §1 structure and passes the boundaries lint
- [ ] Domain + use-case tests; RLS tests for new tables; smoke test updated
- [ ] All UI states covered; checked on both phones, installed icon
- [ ] App `README.md` updated; ADR written if a real decision was made
- [ ] Migration reviewed; types regenerated
- [ ] CI green and PR approved by Deon; it goes live with the next deploy Deon green-lights (ADR-0009)
