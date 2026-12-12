# Progress

## 2026-12-12 — Calendar: screens on sample data
- Agenda, week and month views, quick add with preview and am/pm check, event sheet, badges, new-since-last-visit sheet; all on browser-held sample data.
- Quick add moved to the bottom bar; deletes are soft with Undo. Not yet viewed on a phone.

## 2026-12-12 — Calendar: schema and domain
- Date rules, repeats and the quick-add parser ported from the old deashcal app to typed domain code with 43 tests.
- Schema `calendar` for badges, events and seen marks, with pgTAP tests. People become household badges plus one shared badge. Not applied to production.

## 2026-12-12 — Our Hub home screen
- Design A on phones, L from 1024 px, B colours in dark; Home and Settings bar; event cards are sample data.
- Services set up and sign-in works; backups go to encrypted GitHub artifacts. Phone installs not yet confirmed.

## 2026-12-12 — Merge and first setup
- PRs #1–#8 merged. Migrate workflow targeted the local database; fixed with `--remote`. Deon is setting up services.

## 2026-12-12 — Operations
- Daily heartbeat cron, weekly encrypted backup, restore check in CI, preview smoke test. All need secrets.

## 2026-12-12 — App template and icons
- `pnpm new-app <slug>`, per-app manifest and generated icon, sign-in without leaving the app address. Phone install untested.

## 2026-12-12 — Shell screens
- Directory from `src/apps/registry.ts`, `sample` app with its own theme. Wireframe awaits approval: https://claude.ai/artifact/6zfvVPwHrKZZuxpeaDxYxT

## 2026-12-12 — Design system
- Tokens, button, input, sheet, list row, states, toast (ADR-0006 proposed). Look is neutral until chosen.

## 2026-12-12 — Login
- Email code sign-in, session guard in `src/proxy.ts`, household seed script. Needs custom SMTP and env vars.

## 2026-12-12 — Database
- `core` schema, household RLS, soft delete, pgTAP tests; migrate workflow. Not yet applied to production.

## 2026-12-12 — Test tooling and CI
- Vitest, Testing Library, Playwright, pgTAP, each with one passing test; CI workflow.
- No Docker images in the cloud workspace: database tests run only in CI.

## 2026-12-12 — Repo setup
- Next.js 16 + TS strict + Tailwind 4 + shadcn (configured by hand; ui.shadcn.com was blocked).
- ESLint: no `function`, layer and cross-app boundaries. Prettier. Docs copied into `docs/`.
- Real `pnpm build` not yet run: Google Fonts is blocked in the cloud workspace (passed with fonts stubbed).
- ADR-0003 accepted, ADR-0004 file names. Next: test tooling and CI.
