# ADR-0035: Claude connects as the person, with a short list of tools

Date: 2027-01-02 · Status: proposed

Context: Deon and Ash send Claude a reel and the place should arrive in Places (design of 2 Jan). Until now Claude either could not reach our data, or reached all of it through a connection to the whole Supabase project, which our rules forbid for production. The roadmap has an MCP server in Phase 3 for the same reason; Places needs it first.

Options for who Claude acts as:

- A) A secret in the connector's address. Quick, but addresses end up in logs, and it cannot tell one of us from the other.
- B) The service role behind our own check, as friends' cards work (ADR-0029). One mistake in our code could reach everything.
- C) The person themselves, through Supabase's own OAuth server. Row-level security then applies as it does in the app.

Decision: C.

- **One address, `/api/mcp`, and one list, `src/apps/mcp-tools.ts`.** Each app exports its tools from `index.ts`, as it does its reads for Ask. No tool deletes, and none approves a place. Each request carries its own token, and nothing is kept between two. Macros and Fitness can join the same way.
- **The token is a full sign-in for that person.** Supabase's OAuth scopes limit what a token says about someone, not what the database gives it. So the database itself refuses a token with a `client_id`, which only a connector's has, anywhere but schema `pins`: `gate.limit_connectors` runs before every Data API request, and a restrictive policy says the same for storage. Even if the token leaked, Money stays closed.
- **Our route takes only such a token,** never one from our own sign-in.
- **Nobody can register a connector.** Dynamic registration stays off; we register one client for Claude by hand, with its callback address. The page where we allow it, `/oauth/consent`, refuses to go back to any address but Claude's.
- **New dependency:** `@modelcontextprotocol/server`, the protocol's official library (Apache-2.0). Writing the protocol by hand would mean following its versions ourselves. Vercel's wrapper, `mcp-handler`, adds nothing we need.

Consequences: each of us allows Claude once, as ourselves, so a place shows who added it. The gate runs on every request of every app. It reads no table, so it costs next to nothing, but a mistake in it would stop the whole superapp; to turn it off, run `alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';`. An app that joins needs its schema added to the gate, which is a migration and so a decision. Supabase's OAuth server is in beta. Not tested here: whether such a token can change the account's own email through Supabase Auth, which the gate does not cover.
