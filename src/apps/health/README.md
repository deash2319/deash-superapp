# Health (`health`)

Purpose: look back on food and training together, and plan ahead, on a laptop. The phone keeps Macros and Fitness for logging.
Status: beta. In the laptop sidebar in place of Macros and Fitness (`laptop` in the manifests); not on the hub or on phones. Design: `claude/handover/2026-12-30-health-desktop-design.md` in the project's docs. How it reads other apps: ADR-0028.

## Pages

| Address | What | Whose screen |
| --- | --- | --- |
| `/health` | This week: the running total against target | Health |
| `/health/trends` | Every day as a knitted patch, or one long running total; usual week, weight, protein, workouts, a recap | Health |
| `/health/plan` | Next week: your bank of lifts, threads to each day, drafted by the coach and changed by dragging | Fitness (`FitnessPlanDesktopScreen`) |
| `/health/history` | History, Macros tab: every day as a trail, newest first, with a column for each meal. `?day=` opens one | Macros (`MacrosTrailScreen`) |
| `/health/history/training` | History, Fitness tab: every workout as hills in the order logged | Fitness (`FitnessHillsScreen`) |
| `/health/body` | Body: what you trained beside how it feels, what stands out, and injuries over 12 weeks | Fitness (`FitnessBodyDesktopScreen`) |
| `/health/friends` | Friends: how friends' days are going, and what they see of you (ADR-0029) | Fitness (`FitnessFriendsDesktopScreen`) |

A screen of another app gets what is Health's as props: the switch between the two histories, the dates, and which days count.

From 1024 px. A narrower window is pointed to Macros and Fitness.

Health has no Settings, so its Feedback is a button beside the sun and moon pill of every page (`HealthFeedback`, put there by `HealthShell` through `BesideThemePill`). It opens Health's notes in a panel on the right.

## Data

Health has no tables. `src/apps/health-sources.ts` hands it a `HealthStart`: both people's foods as totals, their exercise, their targets, and your weigh-ins and next workouts. `HealthStoreProvider` holds it, and reads it again when the pages open, when the laptop comes back and after food is added.

What you say about a day ("Yes, count it", "Leave it out", or a meal marked skipped) is saved in Macros, in `macros.day_marks`, so the phone and the laptop agree. `src/apps/health-actions.ts` passes answers on. Answers from before 31 Dec 2026, kept in a browser (`health:day-answers`), are moved there the first time Health opens in it (`useOldHealthAnswers`).

## The rules (`domain/health-log.entity.ts`)

- Net for a day = eaten, less exercise, less the target. The number that leads is the sum, called under or over, never praised.
- Today never counts until it is over. It is drawn dotted.
- A day with no food is not a day of eating nothing: it is left out and asked about. So is a day under half that weekday's usual, or under half the target while there are fewer than four others to compare with.
- A small day is not asked about when every main meal without food is marked skipped. A day with only skipped marks and no food is asked about, and counts as eating nothing only after "Yes, count it".
- Any finished day can be left out, in History, with Undo.
- Weeks are compared by the average of the days counted, with how many those are ("100 under a day, 3 of 7 days"), beside the week's total (`paceOf`).
- Lifetime needs four full weeks with every day counted.
- Targets have no history, so an older day is measured against today's target.
- The other person's line is off at first, and only ever adds: your numbers never mix with theirs.
- The recap is written by the app from the numbers (`health-words.entity.ts`), not by AI.
