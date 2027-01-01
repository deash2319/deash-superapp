# ADR-0005: Gym (`fitness`) data model
Date: 2026-12-12 · Status: proposed

Context: Gym logs lifts and cardio and has an AI coach that works out calories burnt, gives form tips and builds a routine from a person's 3-rep maxes around their injuries. The catalog sketched the workout tables; the coach needs maxes, injuries, routines and a way to tell which lifts load which part of the body. Both of us use the app, so training rows belong to one person inside the shared household.

Options:
- A) One `sets` table with nullable lift and cardio columns. Simple, but most columns are empty and the checks get loose.
- B) `workouts` with a `kind`, and separate `lift_sets` and `cardio_entries` (the catalog sketch), plus tables for routines, maxes, injuries and body weight.
- C) Store the routine as one JSON document. Easy to save from the AI, but rows can't point at exercises and the household can't edit one day.

Decision: B.
- Per-person tables (`routines`, `workouts`, `rep_maxes`, `injuries`, `body_weights`) carry `person_id`, which must be a household member; both members can read and write them, as with Aligner treatments.
- `exercises` is shared by the household. `loaded_areas` lists the body areas a lift loads, so routines can leave out or lighten lifts that load an injured area. Library exercises keep a `library_key`, which is what the AI may choose from.
- Routines are `routines` → `routine_days` → `routine_exercises`. One active routine per person. The AI returns a percentage of the estimated 1-rep max; the domain turns it into kilograms from the 3-rep max (Epley) and removes or caps lifts that clash with an injury before anything is saved.
- Injuries have a level: `avoid` (never planned) or `careful` (planned at 70% or less of the max). The app shows that it is not medical advice.
- Calories on a workout always say where they came from: `manual`, `formula` (MET values) or `ai`, and stay editable.
- One open workout per person (`ended_at` null). `workouts.routine_day_id` has no foreign key, so history survives a routine being replaced.

Consequences: A new workout kind is one constant, one table and one lookup entry. A routine is several rows to write, done in one use case. Injury notes are health data: they stay in the household, and only area, side and level go to the AI.

Amendment, 22 Dec 2026 (timed exercises, proposed): an exercise is measured in weight and reps or in time held (`exercises.measure`, `reps` by default, or `time`). A timed set keeps its seconds in `lift_sets.duration_seconds` (1 to 3600), with reps and weight at 0, so planks, wall sits and dead hangs are lifts with sets and rest, not cardio. Chosen over logging them as cardio (minimum a minute, no sets) after Deon's feedback of 17 Dec. Migration `20261222120000_fitness_timed_exercises` is additive; library planks, side planks, wall sits and dead hangs are timed.

Amendment, 30 Dec 2026 (active calories and cardio details, proposed): a workout's calories are active calories, above rest, because Macros adds them to a target that already covers rest (ADR-0017); before, an hour of lifting counted about twice what it added. Workouts from before this keep their figures. Dancing is a cardio activity of its own. A cardio entry keeps an `intensity`, and a dance its `dance_style` and `active_percent`, the share of the session spent dancing, since a cypher is mostly watching and choreography is not. Migration `20261230170000_fitness_cardio_details` is additive and nullable.

Amendment, 30 Dec 2026 (effort and added weight, proposed): a set can keep how hard it was (`lift_sets.effort`: easy, moderate or hard). It is optional, and a blank is read from an earlier set like it, never written. For bodyweight exercises and holds, `lift_sets.weight_kg` is the weight added to the body, not the body's own. Migration `20261230180000_fitness_set_effort` is additive.

Amendment, 30 Dec 2026 (what the coach may plan, proposed): the coach may choose from the household's own lifts and the whole library, not only library lifts already on the list. Library lifts it uses are added when the plan is taken, not when it is drafted. The household's own lifts get a key for that one request, and are left out while an injury is recorded if they have no body areas set. Starting weights come from an estimated 3-rep max, from the last 12 weeks of sets and any max typed in; nothing new is stored for it.

Amendment, 30 Dec 2026 (a workout for today, proposed): a one-off workout from the coach is kept as a routine with one day that is never active, and the workout points at that day. No new table, the cards read its plan like any other, and the weekly routine does not move on. So an inactive routine is either one that was replaced or a one-off; a screen that lists old routines should leave out those whose only day was never repeated, or this needs a column then.

Amendment, 30 Dec 2026 (how the body feels, proposed): a check-in is one row a day in `body_entries`, with a row in `body_feelings` for each part marked. It is saved only when the person submits it: a skipped day has no row, an entry with no feelings means all normal, and nothing carries over except injuries, which stay until marked healed. Both tables are private to their owner (ADR-0008), unlike injuries. `save_body_entry` writes the entry, its feelings and any new injury together. Injuries can now be in any muscle, not only the nine areas lifts load; which muscles a lift works is a fixed list in code, by library key, with a guess from the muscle group for lifts of your own. The coach is sent the latest check-in if it is three days old at most, unless switched off, and the last week's sets by muscle. Feelings are hints: soreness is never scored, and not being sore is never called a bad workout. Migration `20261231100000_fitness_body_entries` is additive.

Amendment, 30 Dec 2026 (a plan that starts on Monday, proposed): a routine planned on the laptop is saved as the active one with next Monday as `started_on`. Until then the app keeps showing the routine it replaces: the newest earlier one of more than one day. No new column. A household where the old plan truly had one day a week would see the new one at once.

Amendment, 31 Dec 2026 (basketball, and time spent moving, proposed): basketball is a cardio activity of its own, MET 6 easy, 7.5 moderate and 8 hard (Compendium 15050, 15055, 15040). `active_percent` is no longer only for a dance: basketball and Other keep it too, as the share of the session spent moving, with the rest counted as standing. It starts at 60% for basketball and 100% for Other, so an Other session burns what it did before. A blank reads as 100%. HIIT and rowing keep none, because their figures already have the pauses in them or go by pace. Migration `20261231110000_fitness_basketball` only loosens two checks.
