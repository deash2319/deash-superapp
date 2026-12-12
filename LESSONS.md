# Lessons

- Supabase CLI 3 in a workflow → pass `--remote` to `db push` / `db dump` → it targets the local stack by default, and CI only runs local.
- After `shadcn add` or any generator → run `pnpm lint` and convert `function` to const arrows → generators emit `function`.
- CI needs the Supabase API or auth → `supabase stop` before `supabase start` → `db start` leaves only the database running.
- Per-app head tags → no `app/manifest.ts` → the file overrides every app's manifest link.
- Overlays in an app → render them inside `<AppTheme>` → portals on `body` lose the app's colours.
- Stopping a local `next start` → stop `next-server` too → it keeps serving the old build.
- Data dump → exclude `storage.buckets_vectors` and `storage.vector_indexes` → `postgres` cannot restore them.
- Server code creates a Supabase client while rendering → `await connection()` first → it reads the clock and Cache Components rejects that in a prerender.
