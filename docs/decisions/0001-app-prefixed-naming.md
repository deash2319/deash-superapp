# ADR-0001: App-prefixed file naming and fitness/macros slugs
Date: 2026-10-22 · Status: accepted; file-name rules superseded by ADR-0004

Context: LOCKD is split into two apps. We want files and DB objects easy to find by app (tabs, search, schema browser).

Options:
- A) A `LOCKD/` group folder with `Fitness_`-style mixed-case DB names. Mirrors the brand, but Postgres folds unquoted names to lowercase, so mixed case needs quoting everywhere and breaks type generation and the Data API. A group folder also invites cross-app imports.
- B) `src/apps/fitness/` and `src/apps/macros/`, all-lowercase names, slug-prefixed files.

Decision: B.
- Slugs are `fitness` and `macros` (replacing `lift` / `fuel`). LOCKD stays as the brand family in manifests and themes.
- DB: schema `fitness`, tables `fitness.<table>`, buckets `fitness-photos`, migrations `<timestamp>_fitness_<change>.sql`.
- Files: entity, use-case, repository, screen and component files start with the slug (`fitness-workout-set.ts`, `macros-meal-row.tsx`). Fixed-name structural files (`index.ts`, `manifest.ts`, `ports.ts`, `constants.ts`, `mappers.ts`, `container.ts`, `actions.ts`, `queries.ts`, `theme.css`, `README.md`) keep their names.
- Hooks live in `ui/hooks/` as `use-<name>.ts` (no slug prefix), exporting `useX`.

Consequences: Easier to find things by app; no quoting in SQL; scaffold generates prefixed names. Slightly redundant names inside an app folder. Docs 00–04 and CLAUDE.md updated in the same change.
