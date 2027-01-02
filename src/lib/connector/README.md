# The connector

What lets Claude use the superapp as one of us (ADR-0035). The address is `/api/mcp`.

## Adding a tool
1. In the app, write `server/<slug>.tools.ts` with `defineTool` and export the list from `index.ts`. A tool's `run` gets input that fits its schema, and a viewer with a Supabase client acting as the person.
2. Add the list to `src/apps/mcp-tools.ts`.
3. If the app's schema is new to the connector, add it to `gate.limit_connectors` and to the storage policy, in a migration, with tests in `supabase/tests/gate`. Without it the database refuses.

Tools never delete. Return `{ ok: false, message }` with words Claude can act on; anything thrown is logged and hidden.

## Turning it on (once)
1. Supabase → Authentication → OAuth Server: turn it on, with the authorization path `/oauth/consent`. Leave dynamic client registration off.
2. Supabase → Authentication → URL Configuration: the Site URL is the superapp's address.
3. Supabase → Authentication → OAuth Apps: add one named Claude, confidential, with the redirect address `https://claude.ai/api/mcp/auth_callback`. Keep its ID and secret.
4. Each of us, on claude.ai in a browser: Customize → Connectors → add a custom connector with `https://<our address>/api/mcp` and that ID and secret. Sign in, and press Allow. It then works in the phone app too.
5. Ask Claude "who am I in the superapp?".

## Turning it off
Turn off the OAuth server in Supabase, or delete the OAuth app there. A token already given works for at most an hour more.
