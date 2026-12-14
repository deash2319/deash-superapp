# Gym (`fitness`)

Purpose: log lifts and cardio at the gym or on a run, see progress, and get help from an AI coach.
Status: building

## Current state

New build from Deon's design board ("Gym · lifts and cardio"); the catalog's old LOCKD app was not used. Rows have `source` and `source_ref`, so old LOCKD data can be imported later.

Screens run on sample data held in the browser (`infrastructure/fitness.mocks.ts`): six weeks into push, pull, legs, part-way through today's push day, with a careful left shoulder. Me has buttons to reset the sample or start from nothing. The AI coach is live (it calls Gemini on the server). Supabase repositories and mappers are in `infrastructure/` (`fitness-rows.supabase-repository.ts`, `fitness.mappers.ts`); the screens switch to them next.

## Top tasks

1. Log the next set, with last time's sets and a suggested weight in view, then rest.
2. Log a run or other cardio.
3. Follow this week's routine, or have the coach build one from 3-rep maxes around injuries.

## Screens

Bottom tab bar like Aligner's: Today, History, Plan, Me.
- Today: routine week, this week's workouts, sets and kcal, then either the workout in progress (a card per exercise with last time's sets, a suggested weight, an injury warning, set chips, weight and reps steppers, Log set starting the rest timer, Undo; Add exercise, Finish, Discard) or the next routine day to start. Log cardio is always there.
- History: the top-set chart for any lift, and past workouts; a workout opens to its sets or cardio, editable calories and Delete.
- Plan: the active routine day by day, with injury warnings. Build (or Rebuild) with the coach: goal, days a week, minutes and an optional note give a preview that says what it left out and why; Use this routine makes it the plan and keeps the old one switched off.
- Me: body weight, 3-rep maxes and injuries (add, edit, delete), the not-medical-advice note, Feedback (notes about any tab, shown on Our Hub), and the sample-data buttons.
- Form tips on each exercise card: the coach's cues, common mistakes and how to work the lift around your injuries.
- Workout sheet: Estimate with the coach replaces the calorie figure with one from the sets or cardio actually done, marked as the coach's.

The design's "Fuel today, from Macros" card is left out: apps never import each other, and a combined today view is a shell feature (catalog, Parking lot).

## Domain

Rules in `domain/`: library exercises and the body areas they load, Epley 1-rep max from a 3-rep max, active injuries and the limit they put on a lift, double-progression weight suggestions, MET calories, routine week and next day, and checks on an AI routine (unknown lifts and `avoid` areas removed, `careful` lifts capped at 70%).

## Data model

Schema `fitness` (ADR-0005). All tables have the household columns and soft delete; `authenticated` has no DELETE.

| Table | Holds |
|---|---|
| `exercises` | the household's lifts: category, loaded body areas, weight step, library key |
| `routines` | one person's plan: goal, days a week, start date, who made it, summary; one active per person |
| `routine_days` | the days of a routine, in order |
| `routine_exercises` | sets, rep range, starting weight and rest for each lift on a day |
| `workouts` | one person's session: lift or cardio, start and end (one open at a time), calories and where they came from |
| `lift_sets` | sets logged in a workout |
| `cardio_entries` | activity, duration, distance and heart rate in a workout |
| `rep_maxes` | heaviest weight for a number of reps (3 by default) and when |
| `injuries` | body area, side, `avoid` or `careful`, note, start and healed dates |
| `body_weights` | weight by date, used for calories |

## AI coach

Calls go through the shared Gemini helper (`src/integrations/ai`) from `server/` only, as server actions (`server/fitness-coach.actions.ts`) that check the caller is signed in. The browser holds `actionsCoach`, which only calls those actions, so the key never leaves the server.

- What is sent is built in `domain/fitness-coach.entity.ts` (`routineAsk`, `formTipsAsk`, `calorieAsk`) and checked again by zod on the server, which drops any field it does not list: lift names and the body areas they load, maxes, injury area, side and level (never the note), body weight, session length and a summary of sets or cardio.
- Gemini's replies are tidied into range (`server/fitness-coach.gemini.ts`), then the domain decides: lifts not in the person's list and lifts that load an `avoid` area are removed, `careful` lifts are capped at 70%, and starting weights come from the person's own maxes.
- Tasks for the per-task rate guard: `fitness-routine`, `fitness-form`, `fitness-calories`.
- The app says the coach is not medical advice, and that on the free Gemini plan Google may keep what is sent.
- In the mock phase the coach reads and writes the sample data in the browser; on a deployment without `GEMINI_API_KEY`, or when signed out, every coach button says it is unavailable.

## Decisions

- ADR-0005: data model.
- Calories: worked out from MET values at once; the coach can refine them; always editable.
