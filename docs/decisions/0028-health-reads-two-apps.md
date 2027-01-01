# ADR-0028: Health reads two apps

Date: 2026-12-30 · Status: proposed

Context: Health is a laptop page set over food and training. The phone keeps Macros and Fitness for logging. Apps never import each other, and Health must not become a second place where food or training is kept, checked or changed.

Options:

- A) Health queries the `macros` and `fitness` schemas itself. Quick, but two apps then own each table's meaning, and a change in one breaks the other quietly.
- B) Everything goes through `core`, as burns do (ADR-0017). Clean, but it copies every meal and set.
- C) Health owns only what needs both apps. A page about one app's data is that app's own screen, shown at a Health address.

Decision: C.

- `src/apps/health` has no tables. This week and Trends are its own. `src/apps/health-sources.ts`, beside `widget-sources.ts`, reads Macros and Fitness through their `index.ts` and hands Health its own types. `src/apps/health-actions.ts` reads them again.
- History's Macros tab is a Macros screen, and its Fitness tab, Plan and Body are Fitness screens. The routes put them under `/health`. They use their app's own stores, use cases and forms, so there is one way to log a meal or a workout.
- Macros lends its "log food" form to Health's own pages as a component passed in by the route.
- A manifest's `laptop` says where an app shows. Health is `only`: in the laptop sidebar, not on the hub, which phones share. Macros and Fitness are `hidden`: left out of that sidebar, while their hub tiles and addresses still open them. Phones are unchanged.

Consequences: no migration, and a rule about food or training still has one home. A screen of another app has to look right in Health's theme, so it uses the shared tokens, not its own. A page that needs both apps has to go in Health. To undo: delete the routes, `src/apps/health` and the two files; nothing is stored there.

Amendment, 2026-12-31 (proposed): what a person says about a day (a meal skipped, "that was everything", "leave it out") has to show the same on the phone and the laptop, so it is saved. Health still has no tables: the marks are about days of food, Macros shows them on the phone too, and so they are Macros' own (`macros.day_marks`). Health decides what they mean for its totals, and `src/apps/health-actions.ts` passes its answers to Macros through its `index.ts`.
