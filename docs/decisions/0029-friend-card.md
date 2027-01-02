# ADR-0029: Friends' apps read a small card through one public route

Date: 2027-01-02 · Status: proposed

Context: Deon and a few friends each built their own health app, and want to see how each other's day is going (brief "Friend Card v1", 1 Jan). Each app answers one question, "how is today going?", with a small card; the apps swap keys by pasting an invite. So for the first time another app, with nobody signed in, reads something from ours. The brief's code is finished and tested, but says to use it unchanged, which our standards don't allow.

Options for what answers a friend's app:

- A) `security definer` functions that `anon` may run, as for the wedding guest page (ADR-0018). The card is worked out from workouts and food, so the rules that Fitness and Macros keep in TypeScript would be written a second time in SQL, and the two would drift. It also needs a schema added to the Data API by hand.
- B) One route on our server, using the service role as the scheduled jobs do (ADR-0010), which looks nothing up until a secret matches.
- C) A card written to a table whenever something is logged. A day would be stored a second time, and it would be wrong after midnight.

Decision: B, inside Fitness, with the card's format exactly as the brief has it.

- **Route:** `/api/friends`, and only that path skips the sign-in check in `src/proxy.ts`. It has no other input than a key or an invite code, both 256 random bits. The key's hash leads to one link, and the link to one person; every query after that is filtered by that person. Friends' apps remember the address, so it must not change.
- **What leaves:** `ownCard` puts on only what is switched on, food and training that are off are not even read, and `cleanCard` drops whatever is not on the agreed list. Weight, injuries, soreness, notes, meal names and targets are not on that list. A workout's name is replaced when it hints at pain or an injury.
- **Who:** friends, invites and switches are private rows (ADR-0008). The other half of the household cannot read them, and everyone starts with every switch off. Deon's four (workouts, calories, protein, progress) are on because he said so.
- **Keys:** ours are kept as hashes. Theirs has to be kept whole, because we send it; it stays on the server. Removing a friend is a soft delete (ADR-0003) that wipes both keys, and a check in the database refuses a removed link that still has one. A used invite is soft deleted in the same transaction that saves the friend (`fitness.accept_friend_invite`).
- **Friends' cards are never stored** on our server: the viewer's own device remembers the last one for two days. **Our Hub Ask does not read them**, nor friends' names, as with friends in Money (ADR-0024), and nothing from a friend goes to Gemini.
- **Two apps:** calories live in Macros. `src/apps/friend-card.ts` reads Macros and Fitness through their `index.ts` and hands over the day, as `health-sources.ts` does (ADR-0028).
- **Our shape, their format:** the brief's file became domain rules, use cases, a repository and a client in `src/integrations/friends`, with its 28 checks carried over as tests.

- **On a laptop:** Health shows Fitness's Friends page too, at `/health/friends`, as it does Plan and Body (ADR-0028), because it takes Fitness's place in the sidebar (Deon, 2 Jan).

Consequences: a friend can connect whatever their app is built with. The service role now also runs behind a public route, so a change to `createSupabaseFriendDoor` or to what the route passes on needs care: the tests feed it private fields to prove they never come out. Fields may only be added to the card, as optional, after agreeing with friends; none may be renamed. Anyone we share with can keep what they saw. To undo: delete the route and its line in `src/proxy.ts`, and every friend sees "could not reach their app".
