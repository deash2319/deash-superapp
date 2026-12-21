# ADR-0018: Public guest page with code access
Date: 2026-12-20 · Status: accepted (Deon, 2026-12-21)

Context: Until now every row in the superapp is readable only by a signed-in household member (architecture, "Per-app schemas"). The wedding guest page has to let people with no account read and write a small slice of the wedding data, using only a code we typed for them (like `Tan1234`). Everyone, children included, has their own code; a code shows its person and their group (the invite), and anyone in a group can answer for the others.

Options:
- A) A Supabase account or magic link per guest. Guests need an email, and every guest becomes a row in `auth.users`.
- B) Server code uses the service role (secret key) to read and write for guests. That skips RLS, so one bug in the page could expose the whole planner.
- C) Narrow `security definer` functions in a `wedding_public` schema that only `anon` may run, with no table grants to `anon`. A code opens a session whose random token is kept hashed; every function takes the token and touches only the token-holder's group.

Decision: C.
- Functions: `open_session(code, client_hash)`, `page(token)`, `save_rsvp(token, guest_id, rsvp, check_back_on)`, `add_song(token, url, title, artist)`, `remove_song(token, song_id)`, `close_session(token)`. Each resolves the token first (`_me`, which `anon` cannot run) and checks any `guest_id` is in the same group. Errors are `P0001` with a short key the app maps to copy.
- Codes ignore spaces and capitals and are unique among live guests. Ten wrong codes from one client (its IP hashed with `WEDDING_GUEST_HASH_SECRET`) in 15 minutes and every code is refused for a while; so is everyone after 200 wrong codes overall, because anyone with the publishable key can call the function with made-up client hashes.
- The token lives in an httpOnly, secure, same-site cookie `wedding_guest`, path `/rsvp`, 180 days. `/rsvp` skips the sign-in rewrite in `src/proxy.ts`.
- Answers close after `settings.reply_by` (Singapore day), checked in the database. Every answer is kept in `rsvp_answers` with who gave it; the latest is on the guest.
- Photos live in the private `wedding-page` bucket. The one service-role use is a server-only helper that signs one-hour links for the paths `page(token)` returned.
- pgTAP proves `anon` has no grant on any `wedding` table, a token can't reach another group, a wrong code returns nothing, the limit triggers, answers close after the date and a deleted guest's token stops working.

Consequences: Codes are stored as plain text, because we need to see them and put them in messages; they are low-value secrets and the limit makes guessing slow. Anything new the guest page needs is a new function, which is the point: nothing else can widen what guests reach. ADR-0011 is amended (per-person answers). The local e2e fake can't run these functions, so the page's e2e runs against a deployed site.

The secret key (`SUPABASE_SECRET_KEY`) never reaches a browser: it has no `NEXT_PUBLIC_` prefix, lives only in Vercel's server settings, and is read only in server-only files (`wedding-guest-photos.server.ts` imports `server-only`, so a build fails if a client file pulls it in). On the guest page it only signs one-hour links for photo paths the guest's own page already lists. Someone could get it only by getting into our Vercel or Supabase accounts, by finding it pasted somewhere (rotate any key that ever was), or through a bug that runs their code on our server; the key is rotated in Supabase if any of those is suspected.
