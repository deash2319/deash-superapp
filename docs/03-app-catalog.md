# App Catalog

One section per mini-app, summarising its README. Each app's full spec lives in `src/apps/<slug>/README.md` (template below) once scaffolded; until then, draft it here. Link design artifacts here.
Everything belongs to the household, except private rows like Money's Mine (ADR-0008). Each app installs as its own home-screen icon, has a bottom tab bar for its main screens and a Feedback section in its Settings. Every port follows `05-porting-playbook.md`.

## Index
| Slug | Name | Status | Usage | Old home | Notes |
|---|---|---|---|---|---|
| fitness | Fitness (workouts: lift + cardio; was Gym) | live | at the gym / on a run | LOCKD (Next.js + Supabase) | Strong-style lifting plus cardio as a second workout kind: routines, sets/reps/weight, duration/distance, history, PRs, body weight. AI coach: calories burnt, form tips, routines from 3-rep maxes around injuries (ADR-0005). Friends' days from fitness apps of their own (ADR-0029). |
| macros | Macros (calories) | live | every meal | LOCKD (Next.js + Supabase); first version built new from Deon's design | Log food + calories/macros, daily target. **First AI consumer:** a photo or a few words → calorie and macro estimate (ADR-0002). |
| health | Health | beta | weekly, on a laptop | New | Looks back on food and training together and plans the next week, over Macros and Fitness, with no data of its own (ADR-0028). Laptop only. |
| calendar | Calendar (was deashcal) | live | daily | Next.js + Supabase | List, week and month, on a phone or across a laptop; quick add in plain words; who it is for shown by colour badges. Bottom bar for the three views; Feedback in Settings. Old deashcal events imported (14 Dec); summaries at 7:30 AM and 9 PM. |
| crochet | sleepyloops (yarn/crochet stash) | to port | rare | Next.js + Supabase | photos; has its own brand/logo |
| travel | Travel planner | to port | rare | Next.js + Supabase | Phase 1 pilot B candidate. Absorbs per-trip Telegram topics. Days, bookings and budget; uses approved places from `pins`. |
| pins | Places | beta | weekly | new | Places to eat and see, saved from reels through Claude and approved in the app; visits with both ratings (absorbs food diary and "foodtotry"). Design: `claude/plans/2027-01-02-places-design.md` in the Project (ADR-0034, ADR-0035). |
| inbox | Notes / quick capture | new | daily | Telegram supergroup | One tagged notes feed replaces the too-specific Telegram topics. |
| aligner | Aligner Tracker | live | several times a day | HTML/JS + Supabase | Wear time against a daily goal, trays, weekly left/front/right photos. One treatment per wearer. Real data imported (14 Dec); reminders, AI photo compare, album photos. |
| money | Money (Mine, Record, Scan, Cards) | live | daily | new | Your own spending (private to you, ADR-0008), shared spending and who owes whom, bills in other currencies, receipts split item by item with each other and with friends, what friends owe and are owed, pots, CSV statement import, both people's cards with bill, fee and expiry checks and MCC lists. |
| nook | Nook (books) | beta | daily | new | A library each, which the other can look into but not change. Progress by page and chapter, half stars, notes and quotes with a private switch, lists, a yearly goal and a streak. Covers or a shelf of spines; each book's page takes its cover's colours. Books and covers from Open Library and Google Books (ADR-0032). |
| wedding | Wedding Planner | live | weekly until the wedding | new | Guests in groups, each person with church, dinner, RSVP (yes, no, maybe), side and categories; dinner seating, budget and payments due, vendors, to-do. Built from Deon's design. A public guest page at `/rsvp` opens with each guest's own code (ADR-0018). |

Our Hub Ask can read all eight live apps with data of their own (ADR-0013; Money only the asker's own Mine plus Us); what each read holds is in `src/lib/assistant/README.md`.

Display names for Fitness/Macros are placeholders — keep the LOCKD brand family (shared logo mark, different accent colour per app). Slugs, schema names and file prefixes are fixed by ADR-0001; file names by ADR-0004.

## Why LOCKD is two apps
Workouts and calories are logged at different moments (mid-set at the gym vs at a meal). A separate icon for each opens straight into the one action you need. They share a brand, not data:
- Body weight lives in `fitness` (measurements, like Strong).
- Calorie target lives in `macros`.
- A combined "today" view is a shell feature later (Parking lot), not the apps importing each other.

## Fitness: lift and cardio as workout kinds
Cardio is not its own app: it is a second **kind** of workout inside `fitness`, so history and the "today" view stay in one place. The two kinds log different things, so they get separate tables rather than one table of nullable columns.

Settled in ADR-0005 (`src/apps/fitness/README.md` has the tables). Original sketch: `fitness.workouts` (kind `lift` | `cardio`, started_at, ended_at, note) → `fitness.lift_sets` (workout_id, exercise_id, set_no, reps, weight) and `fitness.cardio_entries` (workout_id, activity, duration_s, distance_m, avg_hr?); `fitness.exercises` (catalogue with kind + category); `fitness.body_measurements`. Kinds live in `WORKOUT_KINDS` in the domain constants, so a new kind (mobility, sport) is one constant, one table and one lookup-map entry.

## Macros: AI from day one
The Macros port is designed around the `EstimateMealPort` (application layer) so the food-photo estimate is first-class from the start: `estimate_source` (`manual` | `ai`), optional `ai_confidence`, and every AI-filled value stays editable. Tests use a fake port; the Gemini adapter lives in `src/integrations/ai`.

## Food diary → pins
A pin is a place. A place can have **visits**: date, half stars from each of us, what to reorder and avoid, what was spent, photos, one line (Deon, 2 Jan 2027; it was a verdict per dish). Pins with no visits = to try; pins with visits = been there.

Tables: `src/apps/pins/README.md`.

## Telegram topics → where they go
The supergroup failed because each topic was too narrow. The superapp flips that: **capture first into one place, sort later (or let AI sort).**

| Telegram topic | New home |
|---|---|
| sep seoul, kopi han jan juseyo, china, jb | `travel` — notes/lists attached to that trip |
| foodtotry | `pins` — place tagged food, no visits yet |
| events | `calendar` (event) or `inbox` with a date |
| qrcodes | `inbox` item tagged `qr` (image + label), pinned |
| home things, reno ideas | `inbox` with tags `home` / `reno` |
| General | `inbox` |

Inbox rules: a note = text and/or photo/link + optional tags + optional date + optional "belongs to" link (trip, event, place). Tags are free-form.

**Telegram history import = later backfill (Phase 2).** Export now (Telegram Desktop → Export chat history → JSON, include photos); import later via `source` / `source_ref`.

## App README template
```
# <Name> (`<slug>`)
Purpose: one sentence.
Status: to port | building | live | archived

## Current state (playbook step 1)
Old repo / Supabase project · row counts · screenshots
Keep: … · Change: … · Drop: …
User feedback: Deon — … · <her> — …

## Top tasks (step 2)
1. … (≤ 2 taps from opening the icon)
2. …
3. …
Flows · Wireframes: <Design artifact link>
Look & feel: accent, font, icon, brand family

## Domain & data (step 3)
Entities + rules · Tables + key columns (+ source/source_ref, soft-delete columns) · Old → new column mapping
ADRs: ADR-00NN …

## Integrations
AI / Telegram / MCP tools / ComfyUI — what and when

## Done when
Definition of Done (standards §10) + app-specific criteria
```
