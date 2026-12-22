# Plan: every open feedback note (22 Dec)

Source: `core.feedback`, rows not deleted and not done, read 22 Dec 05:45 UTC: 18 notes (17 open, 1 backlog); 8 already done, 10 to fix.
Deon closes each note himself after trying it; nothing here changes a note's status.
Four PRs, one per app, merged in this order once CI is green. No deploy until Deon says.

## Already done in an earlier PR (left as is, waiting for Deon to try and close)

| Note | Done in |
|---|---|
| Macros: % eaten slider when adjusting a logged item | #101 |
| Macros: week day opens that day; photo thumbnails | #101 |
| Macros: resubmit photos from the Photos tab | #101 |
| Macros: Photos tab descriptions overlap | #101 |
| Macros: resubmit photo in the logged meal sheet | #101 |
| Feedback: a note starts as Bug under the Bugs filter | #104 |
| Fitness: exercises sorted by how often they were done | #103 |
| Fitness: rest countdown alert on iPhone | #103, see below |

Fitness rest alerts on iPhone: a web app on iOS can't run a timer or show a local notification
once it is in the background or the screen is off. The only way is Web Push from the server,
which iOS allows (16.4 and later) only for an app opened from its Home Screen icon. That is what
#103 built: the rest end is queued in `fitness.rest_alerts` and a 10-second `pg_cron` job sends
the push. One phone signed up on 18 Dec and a test went out; no workout has been logged since,
so it hasn't been tried on a real rest. Nothing more can be built for this; it needs a try.

## PR 1 — Aligner (`aligner/feedback-fixes`)

1. **Today's arrows move the week strip.** `calendarWeek` takes a day (defaults to now);
   `AlignerWeekStrip` gets the day on screen and shows that day's Monday to Sunday, with the day
   marked. Label says "This week" only for this week.
2. **Tap a tray on Progress → View week / View month.** Tray rows in Your trays become buttons
   that open a small menu sheet with View week and View month. The wear card becomes controlled:
   it holds the view and a focus day; View month opens that tray's first month, View week shows the
   seven days from the tray's start. The month calendar and week chart take that focus day; the
   card scrolls into view.
3. **AI compare (backlog, 14 Dec).** Side by side and no angle picking were done in #67 and #69
   (both after the note), and comparisons have been saved since. What's left is depth: the prompt
   asks for a thorough read of alignment (upper and lower teeth, gaps, crowding, rotation, midline,
   bite where visible), and the reading gets an "Alignment" list of the main changes across all
   views above the per-view notes. Schema field added with a default so saved readings still load.

## PR 2 — Macros (`macros/feedback-fixes`)

1. **Estimate closer to ChatGPT.** Prompt in `server/macros.actions.ts` (`SYSTEM`) asks the model
   to work item by item: name each part, estimate its weight in grams from the hand, plate and
   cutlery, then the kcal, counting cooking oil, gravy, sauces and drink sugar, and add up. Items
   gain `grams`, shown in the sheet's item list. Same free Gemini models (ADR-0002).
2. **Several photos at once.** "Add photos" beside the current single add opens a picker that
   takes many photos. Each is shrunk, sent to the estimate one at a time (free-tier limits), and
   gets its name, kcal and a meal from the photo's time (breakfast before 11, lunch before 3 pm,
   snack before 6 pm, dinner after) that can be changed. Each row has More, which opens the usual
   meal sheet to adjust. Save all logs every row that is ready; a failed row can be retried or
   removed. The single add stays as it is.

## PR 3 — Fitness (`fitness/feedback-fixes`)

1. **Timed exercises (planks).** Option A of the 17 Dec plan: an exercise is measured in reps or
   time. `fitness.exercises.measure` (`reps` default, `time`) and `fitness.lift_sets.duration_seconds`
   (nullable), additive migration with pgTAP. A timed exercise's set chips and stepper show seconds
   (no kg, no reps); library adds Plank, Side plank, Wall sit, Dead hang as timed. Amendment to
   ADR-0005 (proposed).
2. **"Groups not showing the display name".** Deon confirmed (22 Dec) it is the Add exercise
   sheet: the Muscle group and Equipment chip rows get visible headings.

## PR 4 — Shell and feedback form (`shell/feedback-fixes`)

1. **Edit a note after sending it.** The note sheet gets Edit: change the words, Bug or Idea, and
   save. New `editNote` use case (soft-delete rules unchanged; no schema change, `body` and `kind`
   already exist).
2. **Remark on open notes.** The card shows the remark on every note that has one, not only on
   done ones; the sheet lets you add or change a remark while a note is open.
3. **Appearance removed from Settings.** The sun and moon at the top right already switch light
   and dark, so `ThemeEntry` comes out of every app's Settings and the hub's (Deon, 22 Dec: all apps). The "Follow my
   phone" switch goes with it: each app keeps what was last picked with the pill.

## Each PR

Const arrow functions only; tests beside every changed file; soft deletes; sample data only.
"Update the docs" per CLAUDE.md: TODO, PROGRESS, roadmap Parking lot, CLAUDE.md ADR list, ADR
status lines, the touched app's README.
