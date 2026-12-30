# Plan: Calendar on a laptop

Date: 2026-12-30 · Repo read at `3402092` · Status: approved by Deon on 30 Dec, all 5 PRs in one go
Needs first: `claude/handover/2026-12-30-calendar-guardrails.md` (merged and live on 30 Dec, `dd7d653`)
Mock: `claude/handover/calendar-desktop/calendar-desktop-mock.html` (layout only; made-up events, fonts and backdrop left out)

## Why
On a laptop, Calendar is a phone-width column. Deon wants screens that use the space. His fiancée's laptop style is Classic, so Classic has to be as good as Glass.

Counts on 30 Dec: 90 events, 80 of them imported; 40 of 75 timed events have no end time; 11 start from that day on. So it is a light calendar: **List opens first**, and Week must look right when nearly empty.

## What Deon chose
| Question | Choice |
|---|---|
| Views | **List** (was Agenda), **Week** (hour grid), **Month** |
| Her laptop | Wide first, with a switch to phone view |
| Clash hint | Yours and us. Adding for us checks everyone |
| Free evening | Nothing from 7pm; pm and all-day plans count as busy |
| Features | Click to add, clash hint, badge filter, free evenings, public holidays, dragging |
| Words | am and pm only. Dates as the app writes them: "Dec 28" |

## My calls (change any)
1. "Agenda" becomes "List" on the phone too. Addresses stay the same.
2. Tapping a badge in the header filters; renaming and colours move to Settings.
3. The filter is not remembered, so a hidden plan is never missed tomorrow.
4. Dragging needs a mouse or trackpad. On the phone, edit the event.
5. "kiv" plans count as busy, and a clash with one says "kiv".

## Rules
### Layout
- From 1024 px, with layout **Wide**: `data-desktop`, full width, no bottom bar. Otherwise the phone layout. It never depends on Classic or Glass.
- Setting "Calendar on a laptop: Wide / Phone view", per person, in Calendar's Settings.
- Same routes for both: `/calendar`, `/calendar/week`, `/calendar/month?day=`. The switch is links, so Back works. Week takes `?week=`, and the phone's Week gets the same arrows.
- One hook per screen holds state and actions; the phone and desktop views draw it (ADR-0021).
- Header, then quick add, then title, arrows and switch. Quick add's preview, am/pm question and AI card open below the box and push nothing under the pointer.
- An event opens in a side panel (shared, from Wedding), over the right column. The right column hides below 1240 px; the panel then lies over the view.
- Weeks start on Monday, as Month already does.

### List
From today on, one row per event: time, badge colour, title, place, who. Empty days are skipped, months are headed. A several-day event shows once, "until Jan 3". Right: a small month; a day jumps the list.

### Week
- Position and height follow the time. Opens at 9am, or an hour before that week's first event if earlier.
- No end time: drawn one hour tall with a faded bottom edge, and only the start is written.
- am, pm, all-day and several-day events sit in the "any time" row.
- Overlaps: the later one sits partly over the earlier. Three or more at once: two, then "+2".
- Now line on today. Events past midnight continue in the next column (`timedPartsOn`).
- Right: Coming up, starting where the week ends.

### Month
Names in the cells, "+2 more" when full, several-day bars across days. A day opens in the right column, with "Add on this day".

### Click to add
- Click an empty slot: a form opens with the day, the time (half-hour steps), a one-hour end and your badge. Nothing is saved until Save. Drag over empty space to set the length.
- It is today's event form, opened empty: split it out of `calendar-event-sheet.component.tsx`. The phone gets it from "Add on this day" in Month.

### Clash hint (domain `clashesWith(draft, badge, events, badges)`)
- Compare with events on the same badge and the shared one; adding for the shared badge compares with all.
- Timed against timed only. No end time counts as one hour. Ending at 7pm and starting at 7pm is no clash. am, pm and all-day never clash.
- Repeats: look 60 days ahead and name the first clash.
- Shows in quick add's preview, the AI card, the form and while dragging: "You have dinner at 7pm". It never blocks, and ignores the event being edited.

### Badge filter
Badges in the header are on or off. With any off, a line says "Showing ash and us · Show all". Adding for a hidden badge turns it on. Clash hints and free evenings always use every event. Turning the last one off shows all.

### Free evenings (domain `isEveningFree(day, events)`)
- Free when nothing touches 7pm to midnight and there is no pm or all-day plan, on anyone's badge. From today on.
- A quiet mark with the words "both free" in Week's day heading and in Month's day panel; in the Month cell, a small moon with a label for screen readers. Off by default behind "Show free evenings", kept per person.
- Say "nothing planned" in its help text: an empty calendar isn't a promise.

### Public holidays
- A constant list by date, shown as a quiet label on the day. Not events: no clash, no count, no summary, and they don't make an evening busy.
- 2027, from [MOM](https://mom.gov.sg/newsroom/press-releases/2026/0618-public-holidays-for-2027): Jan 1 New Year's Day; Feb 6 and 7 Chinese New Year; Feb 8 (Monday, in lieu); Mar 10 Hari Raya Puasa; Mar 26 Good Friday; May 1 Labour Day; May 17 Hari Raya Haji; May 20 Vesak Day; Aug 9 National Day; Oct 28 Deepavali; Dec 25 Christmas Day.
- Settings says "Public holidays: until Dec 2027", so a missing year is noticed. Check the dates against MOM again when building.

### Dragging (Week and Month, Wide only)
- Starts after 5 px, so a click still opens. Steps of 15 minutes. Escape or dropping outside puts it back.
- Week: move to another time or day; drag the bottom edge to set the end. In the "any time" row, move between days; dropping one into the grid gives it that time. Timed events can't be dropped on the row.
- Month: changes the day and keeps the time. Several-day events move whole.
- **A repeat always asks:** Just this one, Every one (past ones move too), Cancel.
  - Just this one: a new use case `moveOccurrence` adds a one-off copy, then skips that day. If the skip fails, the copy is soft-deleted.
  - Every one: `moveSeries` shifts the start, end, last day and every skipped day by the same number of days.
- After a drop: "Moved dinner to Fri, Jan 1, 7:30pm", with Undo. Uses `was`, so it can't write over the other person's change.
- Keyboard: Alt with the arrows moves the focused event a day or 15 minutes; the new time is read out.
- Written with pointer events, no library: a calendar library would bring its own look and its own repeat rules.

## Data
One migration, `calendar_add_view_settings`, on `core.user_app_prefs` (one row per person per app, own-row writes): `laptop_layout text not null default 'wide' check (laptop_layout in ('wide', 'phone'))` and `shows_free_evenings boolean not null default false`. Read both with Calendar's first load, so the layout is right from the start. pgTAP: the owner writes, the partner can't.

## Build order
| PR | Holds |
|---|---|
| 1 | Shared desktop pieces (see the desktop views handover), the setting, List and Month in Wide, rename to List |
| 2 | Week, its arrows on the phone, click to add |
| 3 | Clash hint and badge filter, phone and laptop |
| 4 | Dragging |
| 5 | Public holidays and free evenings, phone and laptop |

Deon chose on 30 Dec to build all 5 without a pause and fix what comes up along the way. If the hour grid changes later, dragging (PR 4) has to be checked again. Try dragging on sample data, never on the real calendar, until it is deployed.

## Checks for every PR
- Classic and Glass, light and dark, at 390, 1024, 1240, 1440 and 1920 px. The phone looks the same except where this plan says so.
- Text contrast AA, including past events: the mock's are too faint (about 2.3 to 1).
- Loading, empty, error, an event opened, the preview and a form open, not only the full calendar.
- A 48-character title, a week with nothing on, five things in one day, a laptop in another time zone.
- Keyboard only. No real names or events in tests or screenshots.

## Doc edits
- `docs/decisions/0021-desktop-layouts.md`: status to accepted if Deon agrees, and add: `Amendment (Deon, 2026-12-30): Calendar gets desktop layouts next. A person can keep the phone layout on a laptop. Layout never depends on Classic or Glass. A quicker way to do something with a mouse (dragging, clicking a slot) is allowed when the phone can do the same job another way.`
- `docs/02-roadmap.md`, Calendar line: `Desktop List, Week and Month, clash hint, badge filter, free evenings, public holidays (ADR-0027)`.
- `CLAUDE.md`, Decisions: `0027 Calendar on a laptop (proposed)`.

## ADR text
```
# ADR-0027: Moving a repeat, and holidays as constants
Date: 2026-12-30 · Status: proposed

Context: dragging needs one repeat to move without the rest, and the schema stores a repeat once with a list of skipped days. Public holidays have to show without becoming anyone's plans.

Options:
- A) A table of exceptions for each repeat. Complete, but every read, summary and widget has to join it.
- B) Moving one repeat skips its day and adds a one-off event. Holidays are a list in code, checked yearly.
- C) Holidays as imported events. They would count as plans, clash and fill the summaries.

Decision: B.

Consequences: no new table. A moved repeat no longer follows later changes to its series. Someone has to add each year's holidays; Settings shows how far they go. To undo: drop the drag code and the list.
```
