# Gym (`fitness`)

Purpose: log lifts and cardio at the gym or on a run, see progress, and get help from an AI coach.
Status: building

## Current state

New build from Deon's design board ("Gym · lifts and cardio"); the catalog's old LOCKD app was not used. Rows have `source` and `source_ref`, so old LOCKD data can be imported later.

## Top tasks

1. Log the next set, with last time's sets and a suggested weight in view, then rest.
2. Log a run or other cardio.
3. Follow this week's routine, or have the coach build one from 3-rep maxes around injuries.

## Screens

Bottom tab bar like Aligner's: Today, History, Plan, Me.
- Today: week of the routine and sessions done, the day's exercises with planned and logged sets, Log set with a rest timer, the top-set chart, cardio this week, Add exercise, Finish workout with calories.
- History: past workouts.
- Plan: the active routine, and Build with AI (goal, days a week, minutes, note), which says what it left out and why.
- Me: 3-rep maxes, injuries and body weight.
- Exercise sheet: form tips from the coach, aware of injuries.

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

Calls go through the shared Gemini helper (`src/integrations/ai`) from `server/` only. Only what a call needs is sent: exercise names, maxes, injury area, side and level (not notes), body weight and session length. The app says the coach is not medical advice, and that on the free Gemini plan Google may use what is sent.

## Decisions

- ADR-0005: data model.
- Calories: worked out from MET values at once; the coach can refine them; always editable.
