# ADR-0015: Server loads and the household id in the access token
Date: 2026-12-15 · Status: proposed

Context: apps loaded data after the page opened, through server actions that the browser sends one at a time, and every action looked up the household again. Opening Aligner took about 2.5 s of chained requests before anything showed.

Options:
- A) A cookie with the household id.
- B) The household id as a token claim, first loads on the server, server actions for changes only.
- C) One SQL function per app that returns its whole first screen.

Decision: B.
- The Custom Access Token hook `core.custom_access_token_hook` adds `household_id` to the access token.
- `getViewer()` reads it, and falls back to one membership query when it is absent.
- `getHubContext()` (members, names, colours, every app's theme choice) is read once per request.
- Each app's layout loads its first screen in `<Suspense>` (`AppFrame`).
- Changes update the screen first and save in the background.

C rejected: logic stays in TypeScript, and parallel queries inside Tokyo cost about the same.

Consequences: a membership change reaches the token at its next refresh (≤ 1 h) or the next sign-in. RLS stays the source of truth for access; the claim only saves a lookup.

To undo: disable the hook; `getViewer()` falls back to the query.
