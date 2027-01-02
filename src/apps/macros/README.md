# Macros (`macros`)

Purpose: log what each of us eats, with calories, protein, carbs and fat, against a daily target. Food can be counted by AI from a photo or a few words.
Status: building (on Supabase, not yet deployed)

## Current state (playbook step 1)

Built new from Deon's design ("Macros · calories"), not ported: the old LOCKD Macros repo was not part of this task. If its data should come over later, both tables carry `source` and `source_ref` for the import.

Kept from the design: today's calories and what is left, protein, carbs and fat bars, an AI estimate with a range, meals grouped through the day, and a big "Snap a meal" button.

Photo first (from feedback, Dec 2026): the AI sizes the portion from the photo itself (a hand in the frame gives the scale), so the old Small, Regular or Large pick became a "How much did you eat?" slider (5% to all of it, in steps of 5%, starting at all of it). Moving it updates the estimate, the range, each item and the form's numbers at once, and keeps a name or meal already changed. Every way to log sits in one row inside the words box: a camera icon, By hand and Count with AI. The camera icon adds photos (feedback of 31 Dec): it opens the phone's own menu (take a photo, or the photo library), and the number picked decides what comes next, one on this sheet or several on their own. A photo taken on another day offers to be logged on that day (Log on … / Keep …), at the time it was taken. Every meal photo is kept as a square thumbnail for the Photos tab and Today's rows. The square starts as the middle of the photo, moves onto the food when the estimate returns (the AI also gives `foodBox`, where the food is), and "Adjust thumbnail" lets you drag and zoom it; the 480 px thumbnail is drawn from it when saving.

Today opens on the day in the address and keeps the address in step as the arrows move; "Back to today" shows on any other day. The meal sheet can add or change the photo (camera or photos), adjust its square, "Count again with AI", and move the "How much did you eat?" slider, which is worked out from the saved numbers (they are for the share eaten).

Light and dark: the design's greens and amber in both, as `light-dark()` pairs in `macros.theme.css`, picked with the sun and moon pill or following the phone (ADR-0012). Settings has the "Follow my phone" switch.
Added: day-by-day navigation, a Week view against the target, editable targets, a quick re-add of recent foods, Undo after delete, and entry by hand when the AI is busy.
Exercise from Fitness: a calorie bar under the day's total shows everything eaten, with the part burnt by exercise striped at its top and the rest coloured; staying under the dashed target line with the coloured part means the target was hit, and "about … left" adds back what was burnt. Fitness shares burns through `core.activity_burns` (ADR-0017), so the apps still never import each other.

User feedback: not asked yet.

## Top tasks (step 2)

1. Log a meal from a photo or a few words, check the estimate, save.
2. See how much is left today, and how protein is going.
3. Fix or delete something logged by mistake.

## Domain and data (step 3)

Rules live in `domain/`: nutrition sums and scaling, food entries and the meal for a time of day, the AI estimate and its portions, and day and week summaries.

Tables in schema `macros` (household-owned, soft delete, `source` and `source_ref` for an import):

| Table | Holds |
|---|---|
| `targets` | one live row per person: daily calories, protein, carbs and fat |
| `food_entries` | one row per food eaten: local day, time, meal, name, how much was eaten (`eaten_percent`, AI entries), the four numbers, where they came from (`estimate_source` `manual` or `ai`, with `ai_confidence`), note, the thumbnail (`photo_path`), and what the meal was made of (`parts`, see "What a meal was made of"). The old `portion` column stays for older rows and is no longer written. |
| `day_marks` | what a person said about a day: a main meal `skipped`, or the whole day `all` (everything is logged) or left `out`. Never a food |

Both of us can see both people's rows; `person_id` must be in the household. The day is stored as a plain date (`eaten_on`) so a late-night snack stays on the day the phone showed.

Photos are sent to the AI at 1024 px for the estimate and not kept at that size. A 480 px square thumbnail is kept in the private `macros-photos` bucket at `<household_id>/<yyyy>/<photo id>.jpg` (a fresh id per photo, so a changed photo never overwrites the old file), written once (no update or delete policy). An entry logged again from the gallery shares its photo. Reading entries signs every photo in one call (`getOverview`).

### Skipped meals and days left out

A main meal with no food has "Mark skipped" on Today, with Undo. It is a mark, not a food: no 0 kcal entry, nothing in recent foods. A finished day has "Leave this day out", also with Undo: Week shows it pale and keeps it off the averages. Health reads both to decide which days count (its README has the rules), and saves its own answers here. The household sees each other's marks; only the person can change theirs.

### What a meal was made of

The estimate gives each part a kind of food from a fixed list (`FOOD_KINDS`: carbs, protein, vegetables, fruit, dairy, sweets, plain) and whether it is food or a drink (`isDrink`, saved as `servedIn`: `plate` or `cup`). Meals saved before 31 Dec 2026 can say `bowl`, which is read as a plate. The AI picks a word, never a colour: colours are the `--food-*` tokens, drawn by `src/lib/food`, so the same food looks the same every time. `parts` holds the whole portion, before "How much did you eat?".

- A wrong kind, or food that was a drink ("This is a drink"), is fixed by tapping the part in the log or edit sheet. The next food with the same name starts from the corrected kinds (`withRememberedKinds`).
- A food typed in by hand can say what was in it, optionally; left alone, it takes the parts of an earlier food with that name, or none.
- Meals saved before 30 Dec 2026 have no parts. "Count again with AI" fills them in; nothing does so in bulk.

## Screens (step 4)

Four tabs in a bottom bar, like Aligner Tracker: Today (day by day, with "Snap a meal"), Week (calories against the target, averages over the days logged and not left out; tap a day to open it on Today, at `/macros?day=YYYY-MM-DD`), Photos (square meal thumbnails day by day, picture only; tap one to check or fix it, change its photo, or Log again today) and Settings (daily targets, sample data, and Feedback, which files notes on Our Hub against the screen you came from).

The screens read and write the `macros` tables (see "How data flows" below). Without Supabase settings (local work), they fall back to sample data in the browser (`infrastructure/macros.mocks.ts`): two weeks of Singapore meals, with today matching the design, and Settings offers Reset sample and Start empty. Every screen, component and hook has a test beside it.

### On a laptop, inside Health

`MacrosTrailScreen` is Health's Macros history (ADR-0028): a row a day with the week's running total going through it, a column each for breakfast, lunch, dinner and snacks, all as wide (food on a plate and a drink as a glass, sized by calories, coloured by kind; no times), and the day picked on the right, to fix a meal or add one with the same sheets as the phone. It loads 60 days and more when asked. Which days count is told to it (`judge`); Macros has no rule for that. `MacrosAddFood` is the log sheet on its own, for Health's other pages. `loadFoodHistories` gives Health both people's food as totals.

## Opening Macros

The layout (`src/app/(apps)/macros/layout.tsx`) reads your targets and the last 60 days of foods on the server with `loadMacrosStart` (`server/macros.queries.ts`) inside `AppFrame`, in the same request as the hub context (ADR-0015). The 60 days count back from the phone's day, taken from its time zone cookie (`getPhoneTimeZone`). The store opens on it with no call from the browser. With no time zone cookie yet (a first visit), nobody signed in, or a failed read, it is null and the store loads from the browser as before, with its own error state. Reads were already your own rows only (`person_id`); a Macros screen for your partner's foods does not exist yet.

## How data flows

1. A screen asks the store (`ui/components/macros-store.component.tsx`) to do something, like save a food.
2. On the database, the store calls a server action in `server/macros.actions.ts`. The browser never talks to Supabase itself.
3. The action checks the input with zod, takes who is signed in and their household from the shared viewer (`getViewer`, ADR-0015) with no read of its own (`openMacros` in `server/macros.queries.ts`), and builds the use cases on Supabase repositories (`server/macros.container.ts`).
4. The use case applies the app's rules and calls a repository (`infrastructure/macros-*.supabase-repository.ts`), which turns the entry into table columns with `infrastructure/macros.mappers.ts` and runs the query as the signed-in person.
5. Row-level security checks every query again: only members of the household see or change its rows, and nobody can `DELETE` (a delete sets `is_deleted`; Undo clears it).
6. The store reads the last 60 days again and the screens update.

The memory repositories (`application/`) run the same use cases for the tests and for the sample data, so the rules are tested once for both.

## AI (ADR-0002)

`estimateMeal` (application) asks an `EstimateMealPort` for an estimate of what the photo shows (or the words describe); the sheet scales it to how much was eaten. The real port is in `server/macros.actions.ts`: a server action that checks someone is signed in, then calls Gemini through `src/integrations/ai`, so the key never reaches the phone. Tests use a fake. AI-filled numbers stay editable and are saved with `estimate_source = 'ai'`.

The prompt (`SYSTEM` in `server/macros.actions.ts`, version of 22 Dec, from the "not as accurate as ChatGPT" feedback) has the model work item by item: name each part, estimate its weight in grams from the hand, plate and cutlery, work out its calories as eaten, add the hidden calories (frying oil, oily rice, gravy, coconut milk, sauces, drink sugar), then add the parts up. Each item comes back with its `grams`, listed in the sheet with its kind of food (below). Same free Gemini models.

Several photos at once (feedback of 21 Dec): picking two or more with the log sheet's camera icon opens `MacrosBatchSheet` with them, each photo its own meal. Up to 10 photos at a time; `useMacrosPhotoBatch` reads and counts them one at a time (the free tier allows a few calls a minute), and each gets its name, numbers and a meal from the time it was taken (`photoBatchDay`: on the day it was taken if the app shows that day, else on the day opened). Each row has a meal picker, More (the usual form, to change the numbers) and Remove; a failed one has Try again. Save all logs the ready ones as AI entries with their square thumbnails, framed on the food. Logging one photo is unchanged.

The free Gemini tier is small (a few requests a minute, and a daily cap), and Google may use what is sent on that tier to improve its products.

## Our Hub Ask

Ask on Our Hub reads Macros through `server/macros.assistant.ts` (ADR-0013: both people's food logs, labelled). Each read returns `asker` (the person asking) and `otherPerson` (the other household member, with their name, or null), read with the asker's session so RLS decides what it sees. Days are the asker's days, in their time zone.

| Read | Holds |
| --- | --- |
| `macros.today` | targets, today's calories, protein, carbs and fat, calories left, exercise burnt, and each meal's foods with their calories and protein |
| `macros.week` | each of the last 7 days' totals and exercise burnt, days logged, averages over logged days, days near the calorie target |

No photos are signed or sent, and notes and ids stay out. Asking writes nothing.

## Hub widgets
What Macros offers the hub's home (ADR-0025), in `ui/widgets/`:
- Calories left (`macros.calories-left`), by the Today screen's rule, so exercise is given back; and Calories, last 7 days (`macros.week`), with the other person's bars on a switch (ADR-0013).
- Both read `server/macros-logs.queries.ts`, shared with Ask.
