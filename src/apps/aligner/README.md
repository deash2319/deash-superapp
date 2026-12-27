# Aligner Tracker (`aligner`)

Purpose: track how long clear aligners are worn each day, which tray is in, and weekly progress photos.
Status: building

## Current state (playbook step 1)

Old app: plain HTML and JavaScript on Vercel with its own Supabase project (repo `aaaaaash-198/aligner-tracker`).
Screens: Today, Photos (add or edit a week, Compare), Progress, Settings, first-time Setup, sign-in.
Row counts: not taken yet; Deon migrates the real data himself.
The old `supabase.sql` is older than the app: it lacks `photo_checkins`, `push_subscriptions` and the `is_deleted` columns, so the old tables here are read from `app.js`.

- Keep: aligners count as worn unless a break is logged; one tap to take them out or put them back in; past entries by hand; tray day and next change; keep tray longer and next tray; weekly left, front and right photos with a note; compare two weeks; the lilac and peach look and the app icon.
- Change: data belongs to the household, so both of us can see it, with one treatment per wearer; sign-in moves to the shell's email code; photo paths start with the household.
- Rebuilt: push reminders when aligners are out for 30 minutes and 1 hour (see Integrations). The old sender was not in the repo files, and a subscription only works for the site that made it, so old phone sign-ups could not move: the wearer turns reminders on again from Settings.

User feedback: photos can come from the phone's album as well as the camera (Dec 2026). Each angle on the photo sheet has an Album button under it; tapping the photo still opens the camera. On a new week, the first album photo that says when it was taken, if that was an earlier day since the treatment began, offers to save the week for that day (Use … / Keep today), so it lands in the right week and Compare dates it right. A saved week keeps its day. The date reader is shared with Macros in `src/lib/photo/photo-taken-at.ts`.

## Top tasks (step 2)

1. Take the aligners out, and put them back in (one tap on the home screen).
2. See today's wear time against the goal, and how much time out is left today.
3. Add this week's photos.
4. See how each day and each tray went (the smile calendar on Progress, this week's faces on Today).

## Domain and data (step 3)

Rules live in `domain/`: a day's worn and out stretches (`aligner-wear-day.entity.ts`), the time out left today, the smile calendar and the tray recap (`aligner-calendar.entity.ts`, design of 22 Dec; see Calendar below), tray day and next change, tray changes, and week numbers (`aligner-treatment.entity.ts`); the tray worn on a given day (`aligner-tray-change.entity.ts`).

Tables in schema `aligner` (all household-owned, soft delete, `source` and `source_ref` for the import):

| Table | Holds |
|---|---|
| `treatments` | one live row per wearer: start, current tray and its start, totals, extra days, daily goal |
| `out_breaks` | times the aligners were out; `ended_at` is null while they are out, and only one can be open; `reminded_30_at` and `reminded_60_at` mark reminders sent |
| `photo_checkins` | a week's left, front and right photo paths and a note; at least one photo |
| `tray_changes` | each tray put in and when: added at setup and on every "Start tray N", so a past day shows the tray worn then; only the wearer adds them |

Storage: private bucket `aligner-photos`, paths `<household_id>/<treatment_id>/<file>.jpg`.

Old to new columns:

| Old | New |
|---|---|
| `settings.user_id` | `treatments.wearer_id`; `source_ref` = old user id |
| `settings.started_at`, `tray_started_at`, `total_trays`, `current_tray`, `days_per_tray`, `extra_days`, `goal_hours` | same names on `treatments` |
| `out_breaks.id`, `started_at`, `ended_at`, `is_deleted` | `out_breaks.source_ref`, `started_at`, `ended_at`, `is_deleted` |
| `out_breaks.user_id` | `out_breaks.treatment_id` (that user's treatment) |
| `photo_checkins.id`, `taken_on`, `note`, `left_path`, `front_path`, `right_path` | same, with `source_ref` = old id; photos copied to the new bucket path |
| `push_subscriptions.*` | not imported; phones sign up again into `core.push_subscriptions` |

Checks the import must respect: the current tray cannot be past the total, a break must end after it starts, and a check-in needs at least one photo.

## Screens (step 4)

Routes: `/aligner` (Today), `/aligner/photos`, `/aligner/photos/compare`, `/aligner/progress`, `/aligner/settings`. First-time setup shows in place of any screen until a treatment exists.

Today, under the ring (today only): "1h 24m of time out left today", which is 24h minus the goal minus the time out so far and counts down while the aligners are out; once used up it reads "12m over today’s time out". Hidden on past days and on the day treatment started (`timeOutLeft` returns null), and shown view only on the other wearer's day. Overlapping entries count once.

"When did you put them back in?" (`AlignerPutBackSheet`): "Put aligners back in" saves the time of the tap straight away, as before. That time is read at the tap (`freshNow`), because the clock on screen moves once a minute; it also catches up when the app comes back from the background. The button is off until the tap is saved, and a break always ends at least a second after it starts (`endBreak`), as the database requires. If that break was longer than 3 hours (`REMINDER_MAX_MINUTES`, the limit the phone reminders already use for a forgotten tap; exactly 3 hours doesn't ask), a sheet then asks when they went back in, starting at the time just saved. Just now, or closing the sheet, keeps that time; Save this time corrects it through `saveOutBreak`. A time before they came out or after the tap is refused. A refused or offline change doesn't ask.

Today also shows this week, Monday to Sunday, above the ring (`AlignerWeekStrip`): the same faces and bands as the calendar, for the week of the day on screen (the day arrows move it a week at a time, "Week of …" for another week; feedback of 22 Dec), and one link to the month on Progress. `/aligner?day=YYYY-MM-DD` opens that day on Today (a day outside the treatment opens today); the page keys the screen by the day, so the Today tab goes back to today.

Progress: the "Wear time" card switches between **Month** (the calendar, first) and **Week** (the seven bars, unchanged). "Your trays" sits under it: the tray in use ("Day 2 of 7, In now"), then each earlier tray, newest first, with its days, days on goal and average a day, and the total trays at the bottom. "Start tray N" opens a sheet with the recap of the tray being finished, then Start or Cancel. Everything shows view only on the other wearer's treatment. Tapping a tray in Your trays opens a small sheet with View week and View month (feedback of 22 Dec): the wear card switches to that view on the tray's first day, the month calendar opening on its month and the bars showing its first seven days (never past today, with the dates under the bars), and scrolls into sight. The card's own Week and Month buttons still switch freely afterwards.

## Calendar (design of 22 Dec)

| # | Rule |
|---|---|
| R1 | Face = hours. Goal met: big grin, exactly the goal included. Up to 2h short: small smile. More than 2h short: sleepy face. |
| R2 | Colour = tray. Goal met uses the tray's full colour, up to 2h short its pale colour, more than 2h short is always grey. |
| R3 | A tinted band in the tray's colour runs behind all of its days, grey days included. |
| R4 | Five repeating colours: lilac, mint, peach, sky, butter. Tray 6 is lilac again. |
| R5 | Labels follow the goal in Settings. With 22h: `<20h`, `20-22h`, `>22h`. |
| R6 | The legend uses the colour of the tray in use now, in every month shown. |
| R7 | Today is a dashed ring in its tray's colour, with no face until the day ends. |
| R8 | A day with nothing logged, and the day treatment started, are empty circles on the band; they don't count towards goals or averages. |
| R9 | Days before treatment or still to come are empty circles with no band, and can't be tapped. |
| R10 | A change day belongs to the new tray. |
| R11 | Weeks start on Monday. |

Tray colours are `light-dark()` tokens in `aligner.theme.css` (`--tray-full`, `--tray-pale`, `--tray-band` and their inks), picked by `data-tray-colour` on an element. Every face has a spoken label, such as "Tue, Dec 22, tray 3, 21h 10m, 20-22h". Days worn count every day; the average and days on goal use finished days with something logged. No streaks: a missed day would keep resetting them.

Viewing the other wearer (ADR-0013): the app always opens on your own treatment when you have one. When another household member has a treatment too, a switch at the top (`AlignerPersonSwitch`, built on the shared `PersonSwitch`) shows "You" and their name (from `core.profiles`); picking theirs shows their Today, Photos and Progress with a "View only" banner and every change hidden, and Settings stays closed. With no treatment of your own, the app first offers two cards, "Start your own" (setup) and "View <name>'s progress"; while viewing theirs, "You" on the switch goes back to those cards, and the phone remembers the choice (`localStorage` key `aligner:view`), which only matters while you have no treatment. `getSharedOverview` reads theirs, whether or not you have your own; the store refuses any change while viewing, and the database refuses it too: since `aligner_wearer_only_writes`, only a treatment's wearer can add to, change or soft delete it, its breaks, check-ins and photo uploads, while the household can still read everything.

Compare (`/aligner/photos/compare`, from the Compare link in the Past weeks heading): two check-ins side by side, earlier on the left, one row per angle (left, front, right) so each pair lines up; it starts on the first and latest week, and a tap opens a photo full size. `AlignerPhoto` has no width or growth of its own, because `flex-1` inside a column squashed it to no height (the blank Compare of 14 Dec); callers size it.

AI comparison (under the photos on Compare, Ash's idea of 14 Dec): "Compare with AI" sends the angles photographed in both weeks, all at once, to Gemini through `src/integrations/ai` (task `aligner-compare`, `server/aligner.ai.ts`). The phone sends only the two check-in ids; the server downloads the photos itself as the signed-in person (`PhotoRepository.read`) and passes them inline. The answer is a short summary, an overall read, three to five points on how the alignment changed read across all views together (upper and lower teeth, gaps, crowding, rotation, midline, bite; added 22 Dec for a more thorough read, older readings show without it), one to three notes per angle marked clear, slight or hard to tell, and notes on lighting or angle differences. The prompt asks for observations only, never advice, and the screen always says to ask the orthodontist. `tidyReading` cuts the answer to size before it is saved in `aligner.photo_comparisons`, one standing row per pair; it shows again without another call, and "Run again" marks the old row deleted only once the new one is back. Any household member can run and save one, the view-only partner too (the one table without wearer-only writes). Screens run it through the store's `ask`, which works while viewing and refreshes nothing. On the free Gemini tier Google may use what is sent to improve its models.

Light or dark is picked with the sun and moon pill and saved per person for Aligner only (the Appearance card in Settings was taken out on 22 Dec); colours for both modes are `light-dark()` pairs in `aligner.theme.css` (ADR-0012).

`AlignerShell` sits in the route layout and holds the data for every screen, so it stays put between tabs. Screens never change data themselves: they call use cases through `run`.

How the app opens (faster loading plan, Task 5, ADR-0015):
- The route layout wraps the shell in `<Suspense>` and the shared `AppFrame`, which reads the hub context and runs `loadAlignerStart()` (`server/aligner.queries.ts`) on the server, in parallel. That reads your own overview and the partner's shared one together (`Promise.all`) and hands both to the shell as `initial`, so the first screen arrives with the page and the browser makes no load call. If the shared read fails, your own still opens; if the whole load fails or nobody is signed in, the store loads from the browser as before and shows its error state.
- The signed-in person and household come from `getViewer()` (`src/lib/auth/viewer.ts`), read from the sign-in token, so there is no household lookup per request.
- Opening Today signs no photos. Overviews carry photo paths only; Photos, Compare and the check-in sheet ask for the links they show through `useAlignerPhotoUrls(paths)`, which calls the `getPhotoUrls` action (one `createSignedUrls` call). The store keeps each link for 50 minutes (links last an hour) and remembers missing files.
- Changes show at once: each `run` passes a change from `alignerChanges` (`application/aligner-overview-changes.ts`), whose `preview` is shown while the server works and whose `apply` puts the server's answer into the data, with no reload. If the server refuses or the phone is offline, the preview is dropped, the saved state shows again and a toast says so. Setup (`startTreatment`) still reloads after it saves, and a check-in shows once its photos have uploaded.

How a change flows (standards §1):
- `ui/` calls the store's `liveAligner`, which calls the server actions in `server/aligner.actions.ts` (one per use case, same names). Photos are shrunk in the browser to at most 1600 px and sent as form data.
- Each action checks its input with zod, then `getSignedInAligner()` (`server/aligner.queries.ts`) takes the signed-in user and household from `getViewer()` and builds the container on the server. Actions that change data return the updated piece, which the store applies.
- `application/` holds one use case per file (`toggleAligners`, `saveOutBreak`, `saveCheckin` and the rest), each returning a `Result`, plus the repository ports.
- `infrastructure/` holds the Supabase repositories: `aligner.mappers.ts` turns `snake_case` rows into domain objects and back, deletes only mark rows deleted, photos go to the private `aligner-photos` bucket and come back as signed addresses that last an hour.
- Row rules (RLS) and grants are in the `aligner_init` migration: only members of the household can read its rows and photos. `aligner_wearer_only_writes` narrows changes to the treatment's own wearer; `aligner_add_photo_comparisons` lets any member save a comparison.
- The memory repositories (`application/*.memory-repository.ts`, ADR-0007) and the sample data in `infrastructure/aligner.mocks.ts` stay for tests (`createMockAlignerContainer`); the app itself no longer shows sample data.
- Settings has a Feedback section (`src/lib/feedback`): notes go to the Feedback tab on Our Hub, filed against the last screen seen before Settings.

The screens still render in the browser only, because days and times follow the phone's time zone; the data they start from comes with the page.

## Our Hub Ask

Ask on Our Hub reads Aligner Tracker through `server/aligner.assistant.ts` (ADR-0013: both treatments, labelled). Each read returns `asker` (the person asking) and `otherPerson` (the other wearer, with their name, or null), read with the asker's session so RLS decides what it sees. Days are the asker's own (`inPhoneTime`), not the server's.

| Read | Holds |
| --- | --- |
| `aligner.today` | tray in use out of the total, day on this tray, next tray change, trays done, hours worn and out today against the goal, whether the aligners are out now |
| `aligner.recent` | hours worn on each of the last 7 days and whether the goal was met, and the latest photo check-ins with their notes |

No ids, photo paths or photos are sent, and asking writes nothing.

## Integrations

Phone reminders (web push, `src/lib/push`, ADR-0010):
- Settings has a Reminders section (`<PushEntry>`). The wearer turns it on from the app opened from the Home Screen icon (iPhone needs that), and can send a test.
- Every minute, Supabase's `pg_cron` job `aligner-reminders` runs `aligner.has_due_reminder()`. Only when a break has been open 30 or 60 minutes without its reminder does it call `/api/cron/aligner-reminders` (through `core.call_cron_route`).
- That route runs `sendReminders` (`application/aligner-send-reminders.use-case.ts`): for each due break it first claims the mark in the database, then sends to the wearer's phones, so a reminder goes at most once. If both are due, only the 60-minute one goes. Breaks open more than 3 hours are skipped as a forgotten tap.
- The sender reads breaks and phones with the service role, because nobody is signed in (ADR-0010). The test button uses the person's own session.

## Done when

Definition of Done (standards §10), plus: wear time on the Today screen matches the old app for the same breaks.

Tray history (from Ash's feedback, 14 Dec): the tray changes only when the wearer presses "Start tray N" (it asks first), and each change is recorded in `tray_changes`. The line under a day's date shows the tray in at the end of that day (now, for today); the week still counts from the treatment's start. From the current tray's start the treatment's own `current_tray` wins, so a fix in Settings shows at once. Migration `aligner_add_tray_changes` backfilled tray 1 from each treatment's start and the tray in use from its start; trays in between were never stored. "Keep 1 more week" on Progress adds 7 extra days.
