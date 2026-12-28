# deash-superapp

Our household apps in one Next.js app and one Supabase project.

## Run

```sh
pnpm install
pnpm dev
```

## Checks

`pnpm lint` · `pnpm typecheck` · `pnpm format:check` · `pnpm test` · `pnpm test:e2e` · `pnpm build`

`pnpm install` turns on a pre-push hook (`.githooks/pre-push`) that runs typecheck, lint, format and unit tests before every `git push`. Skip it once with `git push --no-verify`.

## Add an app

`pnpm new-app <slug> "Display name"`, then `pnpm format`.

## Set up the services

See `supabase/README.md`.

Start with `CLAUDE.md`, then `docs/`.
