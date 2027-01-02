# Fitness (`fitness`)

Purpose: log lifts and cardio at the gym or on a run, see progress, and get help from an AI coach.
Status: building

## Current state

New build from Deon's design board ("Gym · lifts and cardio"); the catalog's old LOCKD app was not used. Rows have `source` and `source_ref`, so old LOCKD data can be imported later.

Light and dark: the original dark gym look and a light one (white cards on a pale green page, lime buttons, dark lime `--fitness-accent-text` for lime text and icons), picked with the sun and moon pill or following the phone (ADR-0012). Me has the "Follow my phone" switch.

Screens read and write the `fitness` tables in Supabase, for the signed-in person in their household; the live app starts empty. The AI coach calls Gemini on the server. The sample data (`infrastructure/fitness.mocks.ts`: six weeks into push, pull, legs, part-way through today's push day, with a careful left shoulder) is kept for tests only.

## Opening Fitness

The layout (`src/app/(apps)/fitness/layout.tsx`) reads your training on the server with `loadFitnessStart` (`server/fitness.queries.ts`) inside `AppFrame`, in the same request as the hub context (ADR-0015), and hands it to the shell as `initial`. The store opens on it with no call from the browser; signed out or after a failed read it is null, and the store loads from the browser with its own error state. Workouts, routines, maxes, injuries and body weights are read for you only (`person_id`), so your partner's rows are not fetched (ADR-0013). Sets and cardio have no `person_id` and still read the household; the overview keeps only those of your workouts. A Fitness screen for your partner's training does not exist yet.

## How data flows

1. A screen calls `run` or `ask` on the store (`ui/components/fitness-store.component.tsx`).
2. The store calls the browser's `liveFitness` (`server/fitness.client.ts`), which has the same methods as the container but sends each call to a server action.
3. The server action (`server/fitness.actions.ts`) checks the input with zod, takes the signed-in person and their household from the shared viewer (`getViewer`, ADR-0015) with no read of its own, and builds the container for them on the Supabase repositories, with the Gemini coach.
4. The use case (`application/`) applies the rules and asks a repository to read or save rows.
5. The repository (`infrastructure/fitness-rows.supabase-repository.ts`) turns objects into rows with the mappers (`infrastructure/fitness.mappers.ts`) and talks to Supabase with the person's own session, so RLS only lets them reach their household's rows. Deleting is a soft delete (`is_deleted`).
6. The store reads the overview again, and the screens show the new data.

Tests build the same container on memory repositories (`createMockFitnessContainer`), so screens and use cases are tested without a database.

## Top tasks

1. Log the next set, with last time's sets and a suggested weight in view, then rest.
2. Log a run or other cardio.
3. Follow this week's routine, or have the coach build one from 3-rep maxes around injuries; or ask it for a workout for today.

## Screens

Bottom tab bar like Aligner's: Today, History, Plan, Friends, Me.
- Today: routine week, this week's workouts, sets and kcal, then either the workout in progress or the next routine day to start. Log cardio is always there.
  - Log cardio opens on the activity logged last and asks only what it needs: km and minutes for a run, walk, ride or row, metres for a swim, minutes for the rest. Every session has an intensity (Easy, Moderate, Hard, by how easily you could talk). Dance also asks what kind (cypher, class, choreography, other), which sets a starting share of time spent dancing (30, 60, 80 or 60%) to change. Basketball and Other ask for the time spent moving (starting at 60% and 100%); the rest counts as standing. Date and Finished at start at now; an earlier day uses the body weight nearest it. After saving, the sheet shows the active calories and offers the coach.
  - Ask the coach for today (when no workout is in progress): what to train (or let the coach pick), minutes, and an optional note. The coach sees the last two weeks of training, cardio included, and the preview says what it chose and why; Start this workout begins it with its plan on the cards. It is one-off: the weekly plan stays active and does not move on a day.
  - In a workout, one exercise is open at a time (the one last logged, or tapped); the others fold to one line ("2 sets · best 62.5 × 8", or what is planned) and open when tapped. Moving on never "ends" an exercise.
  - The open card shows last time's sets, a suggested weight, an injury warning, set chips, weight and reps steppers that start from the set just done, Log set (starts the rest timer) and Undo. Tapping a done set opens it to change its weight or reps, or delete it.
  - Sets are saved on the phone first and sent in the background (ADR-0016): nothing waits for the network. A line under the workout says when changes are still saving, or kept on the phone with no signal; Finish waits until they are saved. Signed out, sets wait on the phone for the next sign-in. A set the server keeps failing on (three times) lets the others go first and stays, to be changed, deleted or tried again; nothing is dropped unless it can never be saved, such as a set for a workout already finished.
  - Finish on a workout open for more than 4 hours asks when it ended (`FinishSheet`), starting at its last set. Calories by formula stop at 5,000, the most the database holds, so a workout can always be finished.
  - Weight, Reps and Time can be typed as well as stepped, with a comma or a point; Reps and Time keep whole numbers.
  - The rest banner has 1:00, 1:30, 2:00 and 3:00 chips; the length picked is remembered for that exercise on this phone. When a rest starts, a push is asked for at its end (with Rest alerts on in Me), so it arrives with the phone locked; Skip cancels it. When this phone isn't signed up for Fitness's alerts (off, blocked, or not opened from the Home Screen icon), the banner says so and links to Me.
  - Add exercise lists the exercises you have done in the most workouts first, then by name, and filters by muscle group (Chest, Back, Shoulders, Biceps, Triceps, Legs, Glutes, Core, Full body) and equipment (Barbell, Dumbbell, Machine, Cable, Bodyweight, Kettlebell, Other); a new exercise picks both, and its push, pull, legs or core type follows from the muscle group. The two chip rows have visible headings, Muscle group and Equipment (feedback of 17 Dec). A new exercise is measured in Weight and reps or Time held; timed exercises show "Timed" in the list.
  - Timed exercises (planks, side planks, wall sits, dead hangs; feedback of 17 Dec, ADR-0005 amendment): the card has Added weight and a Time stepper in seconds (steps of 5, starting at 30 or the last hold) in place of Reps, set chips read "45 s", "1:30" or "+10 kg · 45 s", the best set is the longest hold at the most added weight, and there is no weight suggestion. Ask gets their longest hold as `heldSeconds`.
  - Bodyweight exercises (equipment Bodyweight): the weight is what was **added** to the body. It starts at 0, sets read "8 reps" or "+10 kg × 8", and suggestions talk about added weight.
  - How hard (optional, on every set): Easy (4 or more reps left), Moderate (2 or 3) or Hard (0 or 1). Left blank, it counts as the newest earlier set of that exercise at the same weight with about the same reps, and the card says so; with none it stays unknown. The answer taken from before is never saved.
  - When the plan wants at least three more reps than last time's heaviest sets had, the suggestion drops to about what those reps allow (Epley, rounded down), so a set of ten after a 3-rep-max day does not start at the max.
  - A lift that loads an injured area is never told to go up. A lift with nothing to go on starts at 0 kg with "start light", so no number looks like advice.
  - A set that beats your best says so once, in a toast: a new 3-rep best, the most reps at a weight, or the longest hold. The first time and warm-ups (under 80% of the best) say nothing.
- History: the estimated 3-rep max of the last six workouts for any lift (bodyweight exercises and holds show their bests in words instead), and past workouts; a workout opens to its sets or cardio, Edit, editable calories and Delete.
  - Edit changes a finished workout: its name, date and times, and its sets and exercises (change, add, remove); for cardio, every field. Nothing is saved until Save changes, and leaving with changes asks first. An end before the start counts as past midnight. A figure from the formula is worked out again when the time (or the cardio effort) changes; one typed in stays, and so does the coach's, with a line saying it is from before the changes. Macros follows (ADR-0017).
  - Delete workout is a soft delete at once, with Undo.
- How your body feels: a card on Today, hidden during a workout and folded to a line once saved. All normal saves in one tap; Mark it opens the body map (`src/lib/body`, shared with Health): pick a feeling, tap the muscles, Front or Back, Right, Both or Left. The arrows go from entry to entry and stop at today; Copy fills today from the last one. Hurts asks Careful, Avoid or Only today, and the first two become an injury. Nothing is saved until Save, and no reminder is ever sent.
- Plan: the active routine day by day, with injury warnings. Build (or Rebuild) with the coach: goal, days a week, minutes and an optional note give a preview that says what it left out and why, and which lifts are new to your list (added only when the routine is used); Use this routine makes it the plan and keeps the old one switched off.
- Me: body weight, 3-rep maxes and injuries (add, edit, delete). The maxes fill in from logged sets: the heaviest weight done for three or more, and about what three reps would be now; a tested max can still be typed in. Also Rest alerts (turn on push for this phone, with a test), the not-medical-advice note, and Feedback (notes about any tab, shown on Our Hub).
- Form tips on each exercise card: the coach's cues, common mistakes and how to work the lift around your injuries.
- Workout sheet: Estimate with the coach replaces the calorie figure with one from the sets or cardio actually done, marked as the coach's.
- Friends: how friends' days are going, from fitness apps of their own (ADR-0029). See "Friends" below.

The design's "Fuel today, from Macros" card is left out: apps never import each other, and a combined today view is a shell feature (catalog, Parking lot). The other way round, each finished workout's calories go to Macros through `core.activity_burns` (ADR-0017).

### On a laptop, inside Health

`FitnessFrame` holds the store for Fitness's laptop screens, which Health shows (ADR-0028). They use the phone's use cases and sheets, opened on the right.

- `FitnessHillsScreen`, Health's Fitness history: a row a week, named by its Monday and Sunday ("14–20 Dec"), a hill for each exercise in the order done, a peak for each set, its height against the best ever. Bodyweight lifts are measured in reps and holds in seconds until weight is added. Threads follow a lift to the next time (thick heavier, thin same, dashed lighter); cardio has none. One lift can be picked and shown alone.
- `FitnessPlanDesktopScreen`, Health's Plan: the bank of lifts (usual ones first, the rest folded), next week, and a thread from each lift to its place in the same thread kinds. Drag a thread's bank end to swap the lift; a click does the same, adds or removes. Every weight comes from the app's rule (`fitness-loom.entity.ts`), never from the coach, and is worked out again on each swap. Lifts an injury rules out are dimmed and asked about first. Nothing is saved until Start this on Monday; the plan now stays until that day (`routinesOn`), and Undo brings it back.
- `FitnessBodyDesktopScreen`, Health's Body: the same check-in as the phone, on a front and back body, beside what the last seven days trained and a guess at how sore that leaves you. What stands out is plain rules (`fitness-body-findings.entity.ts`), most serious first; no AI. Below, each injury's bar over 12 weeks, with a dot for each workout that loaded it, cardio too.

## Friends

A friend has an app of their own, and the two apps swap one small card for today. Nothing else passes between them, and neither side needs an account on the other.

- **What friends see of me**: a switch each for workouts, calories, protein, carbs, fat and how close I am to my targets, and one to pause everything. Off until switched on, each person for themselves. "See what friends see" is the very card a friend gets, made from today's data.
- **Never on a card**, whatever is switched on: weight, body measurements, injuries, how the body feels, notes, photos, single foods, places, or any day but today. `cleanCard` keeps only what the apps agreed on, both on the way out and on the way in, and a workout's name that hints at an injury is swapped for a plain one (`shareableTitle`).
- **Invite a friend** makes a link that works once, for 7 days. **Paste an invite** takes the friend's link, with the message around it.
- Each friend shows their training with the muscles on a small body, their numbers and how close they are in quarters, the time where they are, and how old it is. An app that is down shows its last card with its age; one that paused shows nothing. The last card is kept on this phone for two days, never on the server.
- **Remove** works from both ends: their app is told, and the keys are wiped here (soft delete).

How it flows: the page calls server actions, which use the person's own session. A friend's app calls `/api/friends`, the one address outside the sign-in, and says who it is with its key. `src/apps/friend-card.ts` adds Macros' totals to the card, as apps never import each other. Keys and friends' addresses never reach the browser.

On a laptop, Health shows the same page at `/health/friends` (`FitnessFriendsDesktopScreen`), because Health stands in the sidebar where Fitness would be. Both are `FriendsBoard` in a frame of their own: the column stays phone-wide, and its sheets open on the right.

## Domain

Rules in `domain/`: library exercises and the body areas they load, estimated maxes (Epley; for three reps, from sets of up to ten), records and bests, active injuries and the limit they put on a lift, double-progression weight suggestions, active calories from MET values, routine week and next day, and checks on an AI routine (unknown lifts and `avoid` areas removed, `careful` lifts capped at 70%).

## Data model

Schema `fitness` (ADR-0005). All tables have the household columns and soft delete; `authenticated` has no DELETE.

| Table | Holds |
|---|---|
| `exercises` | the household's lifts: category, muscle group, equipment, loaded body areas, weight step, library key, and `measure` (`reps`, or `time` for a hold). A name is unique per kind of equipment. |
| `routines` | one person's plan, or the coach's one-off for a day (one day, never active): goal, days a week, start date, who made it, summary; one active per person |
| `routine_days` | the days of a routine, in order |
| `routine_exercises` | sets, rep range, starting weight and rest for each lift on a day |
| `workouts` | one person's session: lift or cardio, start and end (one open at a time), calories and where they came from |
| `lift_sets` | sets logged in a workout: reps and weight, or `duration_seconds` for a hold; `effort` when said. `weight_kg` is added weight for bodyweight exercises and holds |
| `cardio_entries` | activity, duration, distance, heart rate and intensity in a workout; for a dance, its type; for a dance, basketball or Other, `active_percent`, the share spent dancing or moving |
| `rep_maxes` | heaviest weight for a number of reps (3 by default) and when |
| `injuries` | body area, side, `avoid` or `careful`, note, start and healed dates |
| `body_entries` | a check-in for a day; private to its owner |
| `body_feelings` | a marked part of a check-in: part, side and feeling; private to its owner |
| `body_weights` | weight by date, used for calories |
| `friend_sharing` | what one person lets friends see: a switch per item, paused or not, and their time zone; private to its owner |
| `friend_invites` | the hash of an invite's code and when it stops working; private to its owner |
| `friend_links` | a friend's name, their app's address, the key that opens their card and the hash of the key that opens mine; private to its owner |
| `rest_alerts` | one pending rest-end push per person, private to them; sent by the 10-second job `/api/cron/fitness-rest` (ADR-0016) |

### Muscles

`domain/fitness-muscle.entity.ts` lists the muscles every library lift mainly works and which help. A new library lift needs a line there (the types say so). `muscleWork` adds up the last seven days by muscle and guesses how each would usually feel. An injury in a muscle limits every lift that works it, helping included. A muscle the latest check-in calls too sore keeps its lifts at last time's weight.

## AI coach

Paused for new features since 31 Dec 2026 (Deon): what is here stays, with bug fixes only, until Claude can connect to the app (`docs/02-roadmap.md`, Phase 3).

Calls go through the shared Gemini helper (`src/integrations/ai`) from `server/` only: the coach use cases run inside the server actions (`server/fitness.actions.ts`), which check the caller is signed in, so the key never leaves the server.

- What is sent is built in `domain/fitness-coach.entity.ts` (`routineAsk`, `formTipsAsk`, `calorieAsk`) and `domain/fitness-coach-today.entity.ts` (`todayAsk`) and checked again by zod on the server, which drops any field it does not list: lift names and the body areas they load, maxes, injury area, side and level (never the note), the last seven days' sets by muscle, the latest check-in if it is three days old at most and not switched off (`bodyAsk`; the ask sheets list it, `CoachSends`), body weight, session length and every set in order (kilograms, reps or seconds held, effort and whether it was said or taken from before, minutes since the set before it), so warm-ups can be told apart, or cardio (with speed, intensity a dance's type, and the share spent dancing or moving). The calorie prompt asks for active calories and adds one line of guidance for each cardio activity done.
- Gemini's replies are tidied into range (`server/fitness-coach.gemini.ts`), then the domain decides: lifts it was not offered and lifts that load an `avoid` area are removed, `careful` lifts are capped at 70%, and starting weights come from the person's own 3-rep maxes (`threeRepMaxes`: the last 12 weeks of sets and any tested max).
- It may plan any lift on the household's list, your own ones included, and any other in the library (`coachLifts`). With an injury recorded, a lift of your own with no body areas set is left out, since it can't be checked, and the preview says so.
- For today it also gets the finished workouts of the last 14 days: how many days ago, minutes, sets and top set per lift, cardio with its intensity; never workout names or notes. What is typed for the coach is sent. A lift done before gets the weight its card would suggest, not one from the coach.
- Tasks for the per-task rate guard: `fitness-routine`, `fitness-today`, `fitness-form`, `fitness-calories`.
- The app says the coach is not medical advice, and that on the free Gemini plan Google may keep what is sent.
- On a deployment without `GEMINI_API_KEY` every coach button says it is unavailable; when signed out, the app asks the person to sign in again.

## Our Hub Ask

Ask on Our Hub reads Fitness through `server/fitness.assistant.ts` (ADR-0013: both people's training, labelled). Each read returns `asker` (the person asking) and `otherPerson` (the other household member, with their name, or null), read with the asker's session so RLS decides what it sees:

| Read | Holds |
| --- | --- |
| `fitness.recent` | workouts in the last 14 days (up to 12 each): date, name, minutes, calories, sets per exercise (kg × reps), cardio (minutes, km, intensity); counts for 7 and 14 days |
| `fitness.progress` | active routine and its days, heaviest set per exercise, tested maxes with an estimated one-rep max, body weight (latest and first logged), current injuries (area, side, level; never the note) |

No ids or notes are sent, and asking writes nothing. Friends and their cards are never read for Ask or the coach: friends agreed to show their day to a person, not to Google.

## Decisions

- ADR-0005: data model.
- ADR-0016: sets saved on the phone first; rest alerts by push every 10 seconds.
- Finished workouts are changed through `reviseLifting` and `reviseCardio`, not `logSet`, which refuses them because the phone's set queue relies on that (ADR-0016).
- ADR-0029: friends' apps, and what a friend's app may read.
- ADR-0017: a finished workout's calories are shared with Macros through `core.activity_burns` (the workouts repository writes them).
- Calories are **active** calories: what a workout added above resting, `(MET − 1) × kg × hours`, because Macros adds them to a target that already covers rest (ADR-0005 amendment, 30 Dec). Worked out at once; the coach can refine them; always editable. Workouts from before keep their old, higher figures.
- MET values come from the 2024 Compendium of Physical Activities (https://pacompendium.com), with their codes in `domain/fitness.constants.ts` and `domain/fitness-calories.entity.ts`. Runs, walks and rides with a distance go by speed; everything else by intensity. Lifting goes by how hard its sets were, as far as known: 3.5 easy, 5 moderate, 6 hard, and 3.5 with nothing known. The part of a dance session not spent dancing counts as standing (1.3 MET).

## Hub widgets
What Fitness offers the hub's home (ADR-0025), in `ui/widgets/`:
- Workouts, last 7 days (`fitness.week`): the calorie estimate kept on each workout, added up per day, with the other person's bars on a switch (ADR-0013). A workout with no estimate counts nothing and says so.
