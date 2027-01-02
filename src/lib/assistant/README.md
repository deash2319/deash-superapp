# Our Hub assistant (`src/lib/assistant`)

Ask on Our Hub (`/ask`) answers questions from the apps' data. This folder holds the logic; the Gemini adapter, queries, actions and screens are in `src/app/(shell)/(hub)/ask/`.

- **Answering** (`assistant-ask.use-case.ts`): one AI call picks the reads a question needs, the server runs only those as the signed-in person (RLS decides what they see), a second call answers from them. It returns a trace of how it went (reads asked for and run, sizes, timings, which step failed and why) that never holds the data read.
- **Who is asking** (ADR-0013): the answer prompt names the asker and the other person (`context.people`). A read that returns both people's data labels it, as `{ asker, otherPerson: { name, … } }`; Money reads only the asker's own and shared data, and the answer prompt says the other person's Mine is private.
- **Prompts** (`assistant-prompts.ts`): `PROMPT_VERSION` is saved with every attempt; change it when a prompt's wording changes.
- **Saved chats** (ADR-0014): each person's chats are private (`owner_id`, ADR-0008). `askInSession` saves the question first, then the answer, then a record of the attempt; follow-ups take earlier answered turns from the saved chat. `retryOf` asks a chat's unanswered last question again.

| Table | One row per | Private |
| --- | --- | --- |
| `core.assistant_sessions` | chat (title, time zone, message count) | yes |
| `core.assistant_messages` | question or answer, in order | yes |
| `core.assistant_runs` | attempt at an answer, with its trace | yes |

## What Ask can read

Every app in the registry has reads, built in `src/apps/<slug>/server/<slug>.assistant.ts`, exported from the app's `index.ts` and listed in `src/apps/assistant-sources.ts` (a test checks all eight are listed; a newly scaffolded app joins once it has reads). All run as the person asking, write nothing, and send no ids, photos, private notes, phone numbers or guest codes. Days are the asker's, in their time zone.

| App | Read | Holds | Whose (ADR-0013) |
| --- | --- | --- | --- |
| Aligner Tracker | `aligner.today` | tray, next change, hours worn today, out now | both, labelled |
| | `aligner.recent` | wear for the last 7 days, latest photo check-ins | both, labelled |
| Calendar | `calendar.upcoming` | plans today to 14 days ahead | every event, badge legend |
| | `calendar.later` | plans 15 to 90 days ahead | every event, badge legend |
| | `calendar.past` | plans in the last 30 days | every event, badge legend |
| Fitness | `fitness.recent` | workouts in the last 14 days: sets, cardio, minutes, calories | both, labelled |
| | `fitness.progress` | routine, best lifts, tested maxes, body weight, current injuries | both, labelled |
| Macros | `macros.today` | today's meals and totals against targets, exercise burnt | both, labelled |
| | `macros.week` | the last 7 days' totals, averages, days near target | both, labelled |
| Money | `money.mine` | Mine this month and last: categories, budgets, tips, newest charges | the asker's own only, never the other person's Mine (ADR-0008) |
| | `money.us` | shared bills, who owes whom, settle-ups, pots | shared |
| Nook | `nook.library` | books on each shelf with place, stars and a line, the year against its goal, days read in a row | both, labelled; never the other person's private ratings (ADR-0032) |
| | `nook.notes` | the latest notes and quotes, with their place | both, labelled; never the other person's private ones |
| Places | `pins.places` | approved places: what, why, where, price, cuisine, hours, good for, warnings | shared |
| Wedding Planner | `wedding.plan` | date, budget, guest and dinner numbers, to-dos, payments, vendors | shared |
| | `wedding.guests` | one line per guest: group, RSVP, dinner, table, dietary, side | shared |

The empty Ask screen shows four example questions, one from each of the first four apps (`askSuggestions`). Each read is cut to its share of `ASSISTANT_LIMITS.dataChars`, so reads list a capped number of rows.

Deletes are soft (ADR-0003): a deleted chat keeps its messages and comes back with Undo. The in-memory repository (`assistant-session.memory-repository.ts`) is for tests; without Supabase settings nobody is signed in, so Ask isn't available.
