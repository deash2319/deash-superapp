# ADR-0007: Memory repositories for tests and frontend mock data
Date: 2026-12-12 · Status: proposed

Context: Each ported app first runs on mock data in the browser so its screens can be reviewed before any real data moves. Use-case tests already need in-memory fake repositories (standards §7 L, §8), but the boundaries lint stops `application/` tests from importing `infrastructure/`, and ADR-0004 has no file type for an in-memory repository or for the sample data.

Options:
- A) Keep mock data in UI state (a reducer). Quick, but the app's actions bypass the use cases and the soft-delete rule, and must be rewritten for Supabase.
- B) Memory repositories in `application/`, used by the tests and by a mock container; sample data in `infrastructure/`.
- C) Memory repositories in `infrastructure/`, with separate fakes in each test.

Decision: B. The screens go through the real use cases from day one, and one fake serves both tests and mocks.
- File type `memory-repository`: `application/<slug>-<entity>.memory-repository.ts`, implementing the port next to it. Pure TypeScript; deletes set a deleted flag and reads skip it, like the database.
- One-per-app file `infrastructure/<slug>.mocks.ts`: the sample data.
- `server/<slug>.container.ts` builds the use cases on memory repositories in the browser while the app is on mock data, and on Supabase repositories once it is wired.

Consequences: Swapping to Supabase only adds `supabase-repository` files and changes the container. `application/` holds a little non-port code. Standards §1 and §2 and CLAUDE.md list the new names.
