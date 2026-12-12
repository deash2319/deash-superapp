# Lessons

- After `shadcn add` or any generator → run `pnpm lint` and convert `function` to const arrows → generators emit `function`.
- CI needs the Supabase API or auth → `supabase stop` before `supabase start` → `db start` leaves only the database running.
- Per-app head tags → no `app/manifest.ts` → the file overrides every app's manifest link.
- Overlays in an app → render them inside `<AppTheme>` → portals on `body` lose the app's colours.
- Stopping a local `next start` → stop `next-server` too → it keeps serving the old build.
- Data dump → exclude `storage.buckets_vectors` and `storage.vector_indexes` → `postgres` cannot restore them.
