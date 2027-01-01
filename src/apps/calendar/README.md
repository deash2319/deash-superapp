# deashcal (`calendar`)

Purpose: our shared calendar.
Status: live. The screens read and save the `calendar` tables in Supabase. Laptop layouts of its own from 1024 px (ADR-0021 and ADR-0027, plan in `docs/handover/2026-12-30-calendar-desktop.md`). The guardrails of 30 Dec are built (`docs/handover/2026-12-30-calendar-guardrails.md`). Without Supabase set up (a fresh clone, unit tests) they run on sample data held in the browser.

## Current state (playbook step 1)

Old app: Next.js 14 (JavaScript) with Tailwind and its own Supabase project. Its code is kept for reference on the unmerged branch `reference/deashcal`, folder `reference/deashcal/`.
Screens: one page with Agenda, Week and Month tabs; a quick-add box with a live preview; an event sheet to view and edit; an am/pm check; a "new since you were last here" sheet; badges with colour pickers; light and dark.
Real data: imported from the old app on 2026-12-14.
The old `supabase/schema.sql` is older than the app: it lacks `location`, `notes`, `link`, `recurrence_until`, `skip_dates`, `period` and the `event_acks` table, so the old tables here are read from `app/page.js` and `components/CalendarApp.jsx`.

- Keep: quick add in plain words ("beach holiday, aug 10 to aug 15", "dinner fri 7pm for ash", "cancel dinner fri"); the am/pm check when a time is a guess; Agenda from today, Week for the next 7 days, Month grid starting Monday; repeats (daily, weekly, monthly, yearly) with an end date and "delete this one"; location, notes and link; "kiv" titles in green italics; who an event is for, by colour; the new-since-last-visit list.
- Change: people become badges tied to household members, plus one shared badge ("us"), instead of hard-coded `ash`, `deon` and `joint`; deletes are soft; sign-in moves to the shell's email code; all of it lives in the superapp's layers.
- Drop: `app_settings.icon_color` (the superapp makes each app's icon); the old app's own sign-in page.

User feedback: not asked yet.

## Top tasks (step 2)

1. Add an event in one line from the home screen.
2. See what is on today and the next few days.
3. Check a day or a month at a glance.

Screens (`/calendar`, `/calendar/week`, `/calendar/month`): the header with badges (tap one to hide or show its events; names and colours are in Settings), a bottom bar with List (called Agenda until 30 Dec), Week and Month like the other apps, and the quick-add bar just above it with "add to" badges, a live preview, and the am/pm check. Tapping an event opens a sheet to view, edit or delete it ("Delete this one" for a single repeat). The ✕ on a repeat asks first: just this one, named with its date, or the whole series; on a one-off it deletes in one tap. Every delete and every edit shows Undo. The "new since you were last here" sheet opens when the other person added something. The theme keeps the old paper-and-ink look and Space Grotesk headings; light and dark are `light-dark()` pairs, with soft pink main buttons in both; the sun and moon pill sits in the header row before the badges, and Settings has "Follow my phone" (ADR-0012).

On a laptop (from 1024 px, ADR-0021) the same addresses show screens that use the width: the header, the quick add in one row (its preview, am/pm question and AI card open below it and push nothing down), then the arrows, the title and a List, Week, Month switch. The arrows and the way back to today come before the title, so they stay put while the month or week beside them changes. An event opens in a side panel over the right column; below 1240 px (`SIDE_COLUMN_MIN_WIDTH`) that column goes and the panel lies over the view. Each person can keep the phone's screens on a laptop in Settings (Calendar on a laptop: Wide or Phone view, `core.user_app_prefs.laptop_layout`, read with the first load). `useCalendarIsWide` decides, never the look (Classic or Glass).

- List: one row for each event from today on, months headed, a several-day event once ("until Jan 3"), and a small month whose days jump the list (`domain/calendar-list.entity.ts`).
- Month: names in the cells, as many as fit with "+2 more", several-day bars across their days (`domain/calendar-month-layout.entity.ts`), and the picked day on the right.
- Week: seven columns of hours, Monday first (`domain/calendar-week-layout.entity.ts`). An event with no end is drawn an hour long and fades out at the bottom; of events at the same time two show, the later partly over the earlier, then "+2", which opens the day on the right. All-day, am, pm and several-day events sit in the "any time" row. Coming up starts where the week ends.
- One hook per screen (`use-calendar-list`, `use-calendar-week`, `use-calendar-month`, `use-calendar-panel`) holds state and actions; `*-phone` and `*-desktop` components draw it. The shell is one frame for both, so what is typed stays when a window changes size.

First screen (ADR-0015): the layout wraps the shell in `<Suspense>` and the shared `AppFrame`, which runs `loadCalendarStart()` (`server/calendar.queries.ts`) on the server. It takes the person and household from `getViewer()` (the sign-in token) and the phone's time zone from the `tz` cookie, reads the calendar, and hands it to the shell as `initial`, so the browser makes no load call. On a first visit with no `tz` cookie, when signed out, or if that read fails, it gives null and the store loads from the browser as below.

Live data: the calendar layout passes `isLive` when the Supabase settings are present. The shell then talks to `server/calendar-live.backend.ts`, which calls the server actions in `server/calendar-data.actions.ts` with the phone's time zone. Each action takes the person and household from `getViewer()`, then runs the same use cases on the Supabase repositories in `infrastructure/` (`createLiveCalendarContainer`). Row-level security keeps each household to its own rows; the grants and policies are in the schema migration, so wiring up needed no new migration. `recurs_until` is a plain date, so the mappers turn it into midnight in the phone's time zone and back (`zonedDateKey`, `zonedMidnight`). An all-day or am/pm event is stored as midnight on the phone that added it; the mappers read back the day that midnight belongs to (`midnightDayKey`), so Christmas stays on the 25th on a phone in another time zone. Events with a time do move with the clock. Lists are read in pages of 1,000, Supabase's limit per request.

Sample data: `infrastructure/calendar.mocks.ts`, built around today. Without Supabase the screens go through the same use cases (`application/`) on memory repositories (ADR-0007), built by `createMockCalendarContainer` in `server/calendar.container.ts`; the footer has Reset and Start empty.

How a change is saved: `ui/components/calendar-store.component.tsx` shows a tap at once (the reducer in `use-calendar-store.hook.ts`), then `saveAction` sends the same change to the backend: the use cases `addEvent`, `saveEvent`, `deleteEvents`, `restoreEvents`, `skipDay`, `unskipDay`, `saveBadge` and `markSeen`. If saving fails, the store says so and reloads what was saved. Loading reads first; only a calendar with no badges yet runs `setUpBadges`, which gives every household member a badge and adds the shared "us" badge (badges are always read afresh, or the very first screen would show none), so opening an existing calendar writes nothing. The server's first load takes the members from the hub context, so it reads no member tables.

An open calendar stays fresh: `useRefreshOnReturn` (`src/lib/ui`) reads the whole calendar again when the app is shown again, when the connection is back, and every 3 minutes while it is on screen (`REFRESH_EVERY_MS`); the hub's quick add only on return. Reads are at least 15 seconds apart. It never reads while a save is running, drops an answer that started before a change made here, and says nothing when a read fails. A form that is open, a line being typed and the scroll position stay as they are: each screen holds its sheets in `calendar-sheets.component.tsx`, around the lists, so a day that empties does not take an open form with it. The "new since you were last here" sheet still opens only on opening the app.

Two people, one event: a save sends the event as the form, the AI card or Undo started from it (`was`). If the stored event is no longer that, nothing is written and the answer is `changed-meanwhile`. The use case `changeEvent` closes the gap between reading and writing: an update only matches the row while its `updated_at` is the one that was read, and tries once more on the newer event, so taking out one day never undoes the other person's edit. The event sheet waits for the answer with Save off (`use-calendar-event-editor.hook.ts`). On a clash it lists what differs, theirs and yours, with Use the latest and Keep mine; if the event was deleted, it keeps the form with Add it again and Close. Changes shown at once (Undo, the AI card, taking out a day) say so in a message and show the latest.

Nothing typed goes without a question: ✕, Escape, a tap outside, Cancel and picking another event ask "You have unsaved changes to …" when the form differs from how it opened. The question is shared with Wedding (`src/lib/ui/unsaved-changes.tsx`), and so is the laptop's side panel (`src/lib/ui/side-panel.tsx`).

Which day was tapped: a repeat is stored once, on its first day, so the lists pass the sheets `{ event, day }` (`EventOnDay`). "Delete this one", its message and the sheet's When use that `day`, never the event's `startsAt`. Every place that takes out one day goes through `use-calendar-delete-one.hook.ts`, whole events through `use-calendar-delete.hook.ts`, and edits through `use-calendar-edit.hook.ts`, so each gives the same Undo.

Past midnight: a timed event also shows on a later day when it still runs after 6am there (`CARRIED_OVER_AFTER_HOUR`), first after the all-day ones and labelled "until 10am"; on a day it runs right through, "until Sun 10am". A party that ends at 2am stays on its own night. This holds for List, Week, Month and its counts, the phone summaries, Ask, and the hub's Next 14 days. Next event and Countdown go by the day an event starts. A repeat follows the same rule from each repeat's own day, and tapping it in the morning opens, or takes out, the night it started. The screens use the phone's clock (`eventsOnDay`, `coversDay`) and the server a time zone (`occursOnDayKey`, `summaryItems`); one table of cases in `calendar-day-events.entity.test.ts` runs both. `timedPartsOn` gives the part of an event on any day, 2am endings included; the laptop's Week goes by it (`timedListingsOn`), so there a party that ends at 2am goes on in the next column.

Adding with the form: Add on this day (Month, and a day opened in the laptop's Week) or an empty spot in Week's hours opens the event form on an event that isn't there yet (`blankEvent` in `domain/calendar-new-event.entity.ts`), with the day, half-hour times, an hour's length and the person's own badge. It is the same form, panel and unsaved-changes question as an edit, and is saved only on Save. Pressing another spot takes the form there with what was typed. Its id stays the same until it is saved, so trying again after a lost connection doesn't add it twice.

The week on the screen is in the address: `/calendar/week?week=2027-01-04` shows the phone seven days from that day, and a laptop the Monday week that holds it.

Clash hint: while a plan is being made, a line says what is on at that time, "You have dinner at 7pm" (`clashesWith` and `clashLabel` in `domain/calendar-clash.entity.ts`, drawn by `CalendarClashHint`). It shows in the quick add's preview, the am/pm question, the AI's card and the form, and never stops anyone. A plan for one person is compared with theirs and the shared ones, a shared one with everyone's. Only events with a time count, kiv ones too; with no end, an hour. A repeat is checked 60 days ahead.

Badge filter: the badges in the header are on or off (`use-calendar-filter.hook.ts`). Screens draw `useShownCalendar()`, which leaves out what is hidden; clash hints use every event. A line says who is showing, with Show all. It is not remembered, turning the last one off shows all, and saving something for a hidden badge turns it on.

Dragging (laptop only, with a mouse, trackpad or pen): `use-calendar-drag.hook.ts` follows the pointer, starting after 5 px, and `use-calendar-week-drag` and `use-calendar-month-drag` say where it is. In Week an event moves in 15-minute steps, its bottom edge changes the end, and what has no hour moves along its row or down into the hours; an event with a time can't lose it. Month changes the day and keeps the time. `use-calendar-move-keys` does the same with Alt and the arrows. All of them only propose; `use-calendar-move.hook.ts` draws the calendar as it would be, then saves on the drop with Undo, sending what the event was so that nobody's edit is written over. The rules are in `domain/calendar-move.entity.ts`. A repeat asks first: just this one skips its day and adds a one-off copy (`moveOccurrence`, ADR-0027), every one moves the whole series, past days too (`moveSeries`), with its skipped days and end date along.

Public holidays: Singapore's, a list by date in `domain/calendar-holiday.entity.ts`, shown as a quiet label on the day. They are not events, so they never clash, count or reach a summary (ADR-0027). Add each year's list when the Ministry of Manpower announces it and move `HOLIDAYS_UNTIL` on; Settings shows it.

Free evenings: with Show free evenings on (Settings, each person's own, `core.user_app_prefs.shows_free_evenings`), an evening from today on with nothing planned for either of you is marked "both free", in Month's cells by a small moon. `isEveningFree` in `domain/calendar-evening.entity.ts` has the rule: nothing touches 7pm to midnight, and nothing is on all day or in the afternoon. It goes by every event, whichever badges are hidden.

Smart add: when the rules can't read a line on their own (no date or time, "move", "reschedule", "push back", "the day after tomorrow", "next weekend", a question, or a cancel that fits no event or several), the button reads Next (or Ask for a question) and the line goes to Gemini through the shared helper (`src/integrations/ai`). The server action in `server/calendar.actions.ts` checks sign-in, then sends only the typed line, today's date, the badge names and each event's title, who, dates and times from yesterday to 60 days ahead (at most 150 events; never location, notes or links). The answer is checked in `domain/` and shown on a card ("Add this?", "Move this?", "Remove just this day?") and nothing changes until you press the button; changes and removals have Undo. Lines the rules can read never leave the browser. Gemini's free tier may use what it is sent.

Settings (`/calendar/settings`, the gear in the header) holds the daily summaries, the badges, free evenings, the laptop layout and Feedback. Feedback: notes go to the Feedback tab on Our Hub, filed against the last view seen (`src/lib/feedback`).

Daily summaries (ADR-0010): each member's Calendar phones get today's plans at 7:30 AM and the next 7 days at 9 PM on that person's own clock, as one notification listing each plan ("Wed 16 Dec: 7pm dinner (us)", at most 15 lines and only as many whole plans as fit in a 300-character notification, then "+N more"). A household with nothing on gets nothing. Turn it on per phone in Settings (`PushEntry`, with a test button). The pg_cron job `calendar-summary-due` calls `/api/cron/calendar-summary/due` every half hour, which checks the cron secret and runs `runCalendarSummary` (`server/calendar.summaries.ts`) with the service role. The rules are in `domain/calendar-summary.entity.ts` (who is due when, for an hour after 7:30 AM and 9 PM, and the message) and `domain/calendar-zoned-day.entity.ts` (which events fall on a day in a time zone, repeats and skipped days included), the run in `application/calendar-send-summaries.use-case.ts`. Each send is recorded in `calendar.summary_sends` first (one live row per person, summary and day), so a retried run never sends twice. If one person's message fails, the run counts it (`failed`), logs the error, takes the record back so a later run can try them again, and carries on with everyone else. The phone saves its time zone (`use-calendar-time-zone.hook.ts`, `core.user_app_prefs.time_zone`) when Calendar opens in a zone it has not saved yet, so after a trip or a move the summaries follow; until then a person is on Singapore time (`DEFAULT_TIME_ZONE`). The two older jobs, `calendar-summary-today` and `calendar-summary-week`, can be unscheduled in a later migration once this is live; they send nothing extra, because each send is recorded once.

## Domain and data (step 3)

Rules live in `domain/`:

- `calendar-day.entity.ts`: local days, date keys, the Monday-first month grid.
- `calendar-event.entity.ts`: the event draft schema, repeats and skipped days, and which days an event or its repeats start on.
- `calendar-day-events.entity.ts`: what a day lists, on the phone's clock: nights that run past midnight, order within a day, the list's days, and the next event (for the hub card, #11).
- `calendar-zoned-day.entity.ts`: the same rule in a time zone, for the summaries, Ask and the hub's widgets, which are built on the server.
- `calendar-event-form.entity.ts`: the event sheet's form, from an event to its inputs and back, and whether anything was typed.
- `calendar-edit.entity.ts`: what differs between two versions of an event, for edits that collide.
- `calendar-quick-add.entity.ts`: the plain-words parser for adding and cancelling, ported from the old `lib/parser.js` (now also reads short day names like "wed", nights that end after midnight like "10pm-1am", and ranges over new year like "dec 20 to jan 3"), and `needsAi`, which decides when a line goes to smart add.
- `calendar-intent.entity.ts`: smart add's request and answer shapes, and `resolveProposal`, which checks the AI's answer against the real events and badges and turns it into an add, change, remove, find or question.
- `calendar-badge.entity.ts` and `calendar-seen.entity.ts`: badges, and which events are new to someone.
- `calendar-move.entity.ts`: an event at another time or day, for dragging, and a whole series moved.
- `calendar-evening.entity.ts` and `calendar-holiday.entity.ts`: free evenings and public holidays.
- `calendar-label.entity.ts`: how times and days read ("9am–11am", "until 10am", "all day", "Tomorrow").

Tables in schema `calendar` (all household-owned, soft delete, `source` and `source_ref` for the import):

| Table | Holds |
|---|---|
| `badges` | who an event is for: one live badge per member, plus one shared badge per household (`member_id` null); name and colour |
| `events` | title, badge, all day or timed, am/pm guess, start and end, repeat with an end date and skipped days, location, notes, link |
| `event_seen` | which events each person has seen, for the new-since-last-visit list |
| `summary_sends` | which daily summary went to whom on which day; written only by the scheduled sender |

Old to new columns:

| Old | New |
|---|---|
| `people.id` `ash`, `deon` | `badges` with `member_id` = that person's user id; `source_ref` = old id |
| `people.id` `joint` | the shared badge (`member_id` null) |
| `people.name`, `color` | `badges.name`, `colour` |
| `events.id` | `events.source_ref` |
| `events.person_id` | `events.badge_id` |
| `events.all_day`, `start_at`, `end_at` | `is_all_day`, `starts_at`, `ends_at` |
| `events.period` | `day_period` |
| `events.recurrence`, `recurrence_until`, `skip_dates` | `recurrence`, `recurs_until`, `skipped_dates` |
| `events.title`, `location`, `notes`, `link`, `created_by`, `created_at` | same names |
| `event_acks.event_id`, `user_id` | `event_seen.event_id`, `user_id` |
| `app_settings.*` | dropped (see above) |

Badges are made on first open: each member gets one named after their profile, plus the shared one. The import should update those rows (match on `member_id`, and `member_id` null for the shared one) rather than add new badges, because only one live badge per member is allowed.

Checks the import must respect: an all-day event has no am/pm; an event ends after it starts; only a repeating event has an end date; a link starts with `http://` or `https://`; a title is 1 to 200 characters. All-day and am/pm events sit at local midnight of their day (Singapore for us), as the old app stored them; copy those times as they are.

## Our Hub Ask

Ask on Our Hub reads Calendar through `server/calendar.assistant.ts` (ADR-0013: every event from both of you). Three reads, each in the asker's time zone and listed the way the phone summaries list them (date, weekday, time, title, badge), with a legend of which badge is the person asking, the other person or shared:

| Read | Covers |
| --- | --- |
| `calendar.upcoming` | today and the next 14 days |
| `calendar.later` | 15 to 90 days ahead |
| `calendar.past` | the last 30 days, not today |

Notes, locations, links and ids are never sent. The reads use the signed-in person's session and never set up badges, so asking writes nothing.

## Integrations

Telegram backfill (events) in Phase 2; MCP tools in Phase 3.

## Done when

Definition of Done (standards §10), and the hub's next-event card reads real events (#11).

## Hub widgets
What Calendar offers the hub's home (ADR-0025), in `ui/widgets/`:
- Add to Calendar (`calendar.quick-add`): the app's own quick add on a store of its own. Lines the rules can read are added at once; anything else goes to the same AI and is checked with you first.
- Next event (`calendar.next-event`), Next 14 days (`calendar.next-days`; a day opens `/calendar/month?day=`) and Countdown (`calendar.countdown`, to one event picked in the widget's settings).
- They read every event and badge once per page (`server/calendar-read.queries.ts`, shared with Ask). Days and times are worked out on the server in the person's own time zone (`domain/calendar-upcoming.entity.ts`).
