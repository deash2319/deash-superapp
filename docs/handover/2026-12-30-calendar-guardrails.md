# Handover: Calendar guardrails

Date: 2026-12-30 · For: Duet · Repo: `deash2319/deash-superapp`, read at `3402092`
Status: approved by Deon to build. Deploy only on his word (ADR-0009). **No migration.**

Build this before the desktop views (`claude/plans/2026-12-30-calendar-desktop.md`). It applies to phone and laptop, with today's layout unchanged. Pieces marked **shared** go in `src/lib`, because Money, Macros and Fitness need them next.

## What is wrong today
| # | Problem | Where |
|---|---|---|
| G1 | An open Calendar never shows the other person's changes; it only loads again when a save fails | `calendar-store.component.tsx` |
| G2 | Two people editing one event: the last save wins, silently | `calendar-save-event.use-case.ts` writes the whole draft over the row |
| G3 | ✕ on a repeat deletes the whole series in one tap | `calendar-event-list.component.tsx` |
| G4 | "Delete this one" in the event sheet has no Undo (quick add's has) | `deleteThisOne` in `calendar-event-sheet.component.tsx` |
| G5 | Closing the sheet mid-edit drops what was typed | `close` in the same file |
| G6 | A timed event past midnight shows only on its first day | `coversDay` |
| G7 | "Delete this one" on an **all-day repeat** removes the first day of the series, not the day tapped | `occurrenceOn` returns all-day events unmoved, and the sheet uses `occurrence.startsAt` as the day |

G7 was reproduced with the app's own functions: a weekly all-day event from 2 Dec, tapped on 30 Dec, skips `2026-12-02` and stays on the 30th. One live event is an all-day repeat; none has its first day skipped yet.

## Rules

### G1 Fresh data (shared: `src/lib/ui/use-refresh-on-return.hook.ts`)
- Read again when the page becomes visible, on `online`, and on `pageshow` from the back/forward cache. In the Calendar app, also every 3 minutes while visible. On the hub's quick add, only on return.
- At least 15 seconds between reads. Never while hidden.
- Never replace newer local changes: skip while a save is running, and drop a read's answer if anything was dispatched after it started (a counter is enough).
- A failed quiet read shows nothing and keeps what is on screen.
- An open form, typed quick-add text and the scroll position stay as they are.
- The "new since you were last here" sheet still opens only on opening the app. It must not pop up over someone's work.

### G2 Edits that collide
Follow Money's `recordFriendPayment`: it sends what the screen showed (`wasPaidCents`) and answers `changed-meanwhile`.
- `SaveEventInput` gains `was: EventDraft`, the event as the form (or the AI card, or Undo) started from.
- `saveEvent` compares `was` with the stored event's editable fields. Different: save nothing and return `changed-meanwhile` (new `CalendarError`).
- Close the gap between reading and writing: the Supabase update also filters on the `updated_at` that was read, and no row updated means `changed-meanwhile`. Keep `updated_at` as the text Postgres sent, since a JavaScript `Date` drops its microseconds.
- `skipDay` and `unskipDay` read, then write the list of skipped days. Give them the same filter, with one automatic retry, so a skip can't undo the other person's edit.
- The sheet stays open with Save busy (`useOneAtATime`) until the answer comes. On `changed-meanwhile`, say "This changed since you opened it", list the fields that differ (theirs and yours), and offer **Use the latest** and **Keep mine**. Keep mine saves again with `was` set to the latest.
- If the event was deleted meanwhile, keep the form and say so, with **Add it again** and **Close**. Today the sheet disappears, because `stored` is gone.

### G3 Deleting a repeat
✕ on a repeating event opens a small sheet: **Just this one** (named with its date), **The whole series**, **Cancel**. One-off events keep today's one tap and Undo. "Cancel gym" in quick add keeps its preview, but the words must say every repeat goes.

### G4 Undo everywhere
"Delete this one" gives the same Undo as quick add (`unskipDay`). Saving an edit in the sheet also gives Undo, as the AI's edit does.

### G5 Unsaved changes (shared)
- Move Wedding's question ("You have unsaved changes to …", Keep editing, Discard) out of `wedding-side-panel.component.tsx` into `src/lib/ui`, and use it in both apps. Wedding must look and work the same.
- Ask on ✕, Escape, a tap outside, the form's Cancel, and picking another event. Don't ask when nothing differs from the start.

### G6 Past midnight
- New domain function `timedPartsOn(event, day)`: the part of a timed event on a day, or null. An event that ends exactly at midnight has no part on the next day.
- Lists, Month and the phone summaries show the event on a later day only if it still runs after **6am** that day, labelled "until 10am". So a party that ends at 2am stays on its own night.
- The desktop Week draws every part, 2am included.
- Repeats follow the same rule from each repeat's own day.
- `coversDay` and `occursOnDayKey` (the summaries) must agree: run both on one table of cases.

### G7 The right day
The sheet takes the day that was tapped as well as the event: `{ event, day }`. Delete this one, its toast and the sheet's "When" use `day`. Never read the day from `startsAt`.

## Tests to write first
- G1: a read that started before a change does not undo it; no read within 15 seconds; a failed read changes nothing.
- G2: same field, different fields, your own second save straight after the first, Undo after the other person's edit, and a skip during an edit.
- G3 and G4: just this one, then Undo, leaves the series exactly as it was.
- G5: open, no typing, close: no question.
- G6: ends 11:59pm, 12am, 2am, 6am, 10am next day, and two days later.
- G7: weekly, monthly and yearly all-day repeats; the first day stays.
- Update `e2e/calendar.spec.ts`: change an event in a second session, return to the first, and see it.

## PRs
1. `calendar: delete the right day, and always with Undo` (G3, G4, G7).
2. `calendar: keep an open calendar fresh` (G1).
3. `calendar: never write over the other person or lose typing` (G2, G5).
4. `calendar: events past midnight` (G6).

## Not in this work
- Repeats on the 29th to 31st skip shorter months. No live event does this today. Leave a test that records it.
- Live updates over a socket. Reading on return is enough for two people.

## Doc edits
- `docs/02-roadmap.md`, Calendar line: `Left: real data migration` becomes `Old events imported (14 Dec). Left: guardrails (30 Dec), then desktop layouts (ADR-0027)`.
- `src/apps/calendar/README.md`: "Deon migrates the real data himself" and "Status: building" are out of date. Add G1, G2 and G6 under "How a change is saved".
- `docs/04-engineering-standards.md` §9, after "Today": `- **Shared data stays fresh:** an app both of us use reads again on return (useRefreshOnReturn), and a save sends what the screen showed, so nobody writes over the other unseen (changed-meanwhile).`
