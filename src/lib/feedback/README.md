# Feedback

Ideas and bug reports about any app, written from that app's Settings and read in the hub's
Feedback tab (`/feedback`). Each note keeps the app slug and the screen it is about.

## Adding it to an app
1. Mount `<FeedbackScreenTracker appSlug="<slug>" />` once in the app's shell, so a note is filed
   against the screen seen before Settings.
2. Put `<FeedbackEntry appSlug="<slug>" screens={…} />` in the app's Settings screen, with the
   app's main screens as `{ path, label }` (usually its bottom-bar tabs). An app without Settings
   opens it in a panel titled Feedback, with `isInPanel` (Health does).

## Data
- Table `core.feedback` (RLS by household, soft delete). Every member reads and changes every
  note of the household, so both of you see each other's notes on any device. Each note shows
  who wrote it, from `core.profiles`.
- How a note travels: the screens call the page's store (`feedback.store.ts`, through
  `use-feedback.hook.ts`); the store calls a server action (`feedback.actions.ts`), which checks
  the input with zod, finds the signed-in person and their household (`feedback.queries.ts`) and
  runs the use case on the Supabase repository (`feedback-note.supabase-repository.ts`). After
  every change the store reads the notes again, and it reads again whenever the app comes back
  to the screen, so a note written on the other phone shows up.
- Use cases (`feedback-*.use-case.ts`) run on the `FeedbackNoteRepository` port. Tests, and local
  work without Supabase settings, run them on the memory repository with sample notes
  (`feedback.container.ts`, ADR-0007).
- Notes written before #24 lived in each browser's local storage. On first open with the
  database, `feedback-browser-notes.ts` moves the ones that were written (not samples, not
  deleted) into `core.feedback`, then clears them from the browser. Moving twice adds nothing,
  and never brings back a note deleted since.

## Presets
- A new note starts as an Idea. On the hub it starts on the app opened last on this device, or on
  Our Hub when there is none; in an app, on the screen seen before Settings. All of it can still
  be changed in the form.
- `<FeedbackScreenTracker>` keeps both: the screen for this visit (session storage), the app for
  the next ones too (local storage, `lastApp`). An iPhone may keep each Home Screen icon's storage
  apart, so there the hub may only know the apps opened from it.

## Follow up
- A note closed as Done has **Not fixed yet** in its sheet, for a fix that didn't work. It asks
  "What's still wrong?" (needed) and puts the note back in Open with a Follow up badge, the list
  showing "Still wrong: …". Undo closes it as Done again with its remark.
- The sheet of a follow-up shows the earlier close remark as "Tried before" and the note as
  "Still wrong", then the usual Move to backlog and Close.
- Generate prompt picks follow-ups up with the open notes and adds "Follow-up: the last fix
  didn't work.", "Tried before: …" and "Still wrong: …", so the IDE doesn't repeat the fix.
- In the table: `status` is `follow_up`, with no `done_at`; `follow_up_note` (1–1,000
  characters, needed for `follow_up`) holds what is still wrong and stays after the next close.
  Migration `core_feedback_follow_up`, pgTAP `011-core-feedback-follow-up`.

## Backlog
- A note can be parked with **Move to backlog** in its sheet: it stays to do, but leaves the Open
  list and Generate prompt, so the next round of work only picks up what is meant for now.
- The board has Open, Backlog and Closed tabs. A backlog note can be
  brought back with **Move back to open**, or closed straight from the backlog.
- In the table: `status` is `backlog`, with no `done_at` (only done and won't do have one).

## Screenshots
- The note form has **Attach a screenshot**, which picks a picture from the phone's photos (no
  camera). The phone shrinks it to a JPEG (`src/lib/photo/photo-shrink.ts`) before it is sent; storage goes through the shared
  `src/lib/photo/photo-bucket.supabase-repository.ts`.
- The file goes to the private `feedback-photos` bucket at `<household_id>/<note id>.jpg`; the
  note keeps `photo_path` (`<note id>.jpg`). The bucket's policy only lets household members
  upload or read; there is no update or delete, so a note's photo is written once.
- Reading the notes signs every photo in one call (`listNotes`); the sheet shows the picture and
  opens it full size, and Generate prompt says "screenshot on Our
  Hub", as the IDE cannot open it.

## Closing a note
- Tap a note to open it in a sheet: the full text, who wrote it, when, and the app and screen.
- Close it as **Done** (remark optional) or **Won't do** (remark needed), up to 1,000 characters.
  The sheet then shows how it was closed, who closed it and when, with the remark.
- Reopening keeps the remark, and the next close starts from it.
- **Edit note** in the sheet changes a note after it was sent: its words, Idea or Bug, and its
  remark (feedback of 22 Dec). The close form is hidden while editing, so it starts again from the
  remark saved there. An open or parked note can keep a remark too; the list shows it in one line
  and the sheet in its own box. A won't-do note still needs one. Undo puts back the
  old words, kind and remark. Use case `editNote`, action `edit`; no schema change.
- In the table: `status` is `open`, `follow_up`, `backlog`, `done` or `wont_do`; `done_at` and `done_by`
  record when and who closed it (for either way of closing); `close_remark` holds the remark.

## Hub and Settings
Both use `<FeedbackBoard>`: underlined Open, Backlog and Closed tabs (`<FeedbackTabs>`), with a
count where there are notes, and no filters (Deon, 2 Jan).

- Each note is a row (`<FeedbackNoteRow>`), not a card: a bulb or a bug, up to two lines of the
  note, its latest remark in one line, and who wrote it. Follow-ups and won't-do notes keep their
  badge. The screen, the dates and the screenshot are in the note, which opens on tap.
- On the hub the rows sit under their app's name with a count. The app with the newest note comes
  first, and inside an app the newest note does (`groupNotesByApp`).
- In an app's Settings, `<FeedbackEntry>` gives the board that app's notes only
  (`getFeedbackStore(appSlug)` reads them with `list({ appSlug })`, so other apps' notes never
  reach the page), with no app name above them, shows the first five with a "Show all" button, and
  has no link to the hub.

## Generate prompt
On the hub, "Generate prompt" (beside Add; only its icon on a phone) opens `<FeedbackPromptPicker>`: every open note (backlog notes are
left out), grouped by app with
its Idea or Bug badge, all ticked, with Select all and Select none, a count and a live preview.
Copy prompt puts the text on the clipboard and changes no note. The wording lives in
`feedback-prompt.ts` (`buildFeedbackPrompt`, a pure function): bugs first as B1, B2…, then ideas
as I1, I2…, each with app › screen, author, date and a ref (the first 8 characters of the note's
id), then the house rules and how to work. The prompt asks the IDE to end by listing the refs it
finished, so they can be closed here.
