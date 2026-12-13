# Macros (`macros`)

Purpose: log what each of us eats, with calories, protein, carbs and fat, against a daily target. Food can be counted by AI from a photo or a few words.
Status: building

## Current state (playbook step 1)

Built new from Deon's design ("Macros · calories"), not ported: the old LOCKD Macros repo was not part of this task. If its data should come over later, both tables carry `source` and `source_ref` for the import.

Kept from the design: today's calories and what is left, protein, carbs and fat bars, an AI estimate with a range and a Small, Regular or Large portion pick, meals grouped through the day, and a big "Snap a meal" button.
Added: day-by-day navigation, a Week view against the target, editable targets, a quick re-add of recent foods, Undo after delete, and entry by hand when the AI is busy.
Left out: the "From Gym" card. Apps don't import each other, so it waits for a shared "today" feed in the shell (catalog Parking lot).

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
| `food_entries` | one row per food eaten: local day, time, meal, name, portion, the four numbers, where they came from (`estimate_source` `manual` or `ai`, with `ai_confidence`), note |

Both of us can see both people's rows; `person_id` must be in the household. The day is stored as a plain date (`eaten_on`) so a late-night snack stays on the day the phone showed.

Photos are sent to the AI for the estimate and not kept, so there is no bucket yet. A meal photo history would add a private `macros-photos` bucket.

## Screens (step 4)

Three tabs in a bottom bar, like Aligner Tracker: Today (day by day, with "Snap a meal"), Week (calories against the target, averages over the days logged) and Settings (daily targets, sample data, and Feedback, which files notes on Our Hub against the screen you came from).

The screens run on sample data in the browser (`infrastructure/macros.mocks.ts`): two weeks of Singapore meals, with today matching the design. Nothing reaches the database yet; Supabase repositories replace the memory ones next. Every screen, component and hook has a test beside it.

## AI (ADR-0002)

`estimateMeal` (application) asks an `EstimateMealPort` for an estimate of a regular portion; the sheet scales it to the portion picked. The real port is in `server/macros.actions.ts`: a server action that checks someone is signed in, then calls Gemini through `src/integrations/ai`, so the key never reaches the phone. Tests use a fake. AI-filled numbers stay editable and are saved with `estimate_source = 'ai'`.

The free Gemini tier is small (a few requests a minute, and a daily cap), and Google may use what is sent on that tier to improve its products.
