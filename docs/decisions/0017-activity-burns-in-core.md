# ADR-0017: Calories burnt are shared through core
Date: 2026-12-16 · Status: proposed

Context: Macros should count what a Gym workout burnt in the day's calorie bar (feedback 15 Dec).
Apps never import each other, and the combined "today" view was parked for the shell
(01-architecture, catalog Parking lot).

Options:
- A) Macros reads `fitness.workouts` directly. Couples Macros to Gym's tables; deleting Gym breaks it.
- B) A shell "today" feed that asks each app. More moving parts than one number needs today.
- C) A small `core.activity_burns` table: Gym writes one row per finished workout with calories
  (id = the workout's id, app slug, time, kcal); Macros only reads it.

Decision: C. Gym's workouts repository is wrapped (`withPublishedBurns`) so every save writes or
takes back the burn, with no change to its use cases; a failed write is logged and repeated on
the next save. Macros reads the person's burns into its overview and draws them as the top,
striped part of the calorie bar; what is left adds back what was burnt.

Consequences: either app can be deleted without breaking the other; another app (a run tracker)
could write burns too. Burns follow the workout's own calories, so editing them in Gym updates
Macros on its next read. Rows read before the table existed simply have no burns.
