# Feedback

Ideas and bug reports about any app, written from that app's Settings and read in the hub's
Feedback tab (`/feedback`). Each note keeps the app slug and the screen it is about.

## Adding it to an app
1. Mount `<FeedbackScreenTracker appSlug="<slug>" />` once in the app's shell, so a note is filed
   against the screen seen before Settings.
2. Put `<FeedbackEntry appSlug="<slug>" screens={…} />` in the app's Settings screen, with the
   app's main screens as `{ path, label }` (usually its bottom-bar tabs).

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

## Closing a note
- Tap a note to open it in a sheet: the full text, who wrote it, when, and the app and screen.
- Close it as **Done** (remark optional) or **Won't do** (remark needed), up to 1,000 characters.
  The sheet then shows how it was closed, who closed it and when, with the remark.
- Reopening keeps the remark, and the next close starts from it.
- In the table: `status` is `open`, `done` or `wont_do`; `done_at` and `done_by` record when and
  who closed it (for either way of closing); `close_remark` holds the remark.

## Hub and Settings
Both use `<FeedbackBoard>`: Open and Closed tabs with counts, Ideas and Bugs filters, and tap to
open. The hub also filters by app. In an app's Settings, `<FeedbackEntry>` gives the board that
app's notes only (`getFeedbackStore(appSlug)` reads them with `list({ appSlug })`, so other apps'
notes never reach the page), shows the first five with a "Show all" button, and has no link to
the hub.

## Generate prompt
On the hub, "Generate prompt" opens `<FeedbackPromptPicker>`: every open note, grouped by app with
its Idea or Bug badge, all ticked, with Select all and Select none, a count and a live preview.
Copy prompt puts the text on the clipboard and changes no note. The wording lives in
`feedback-prompt.ts` (`buildFeedbackPrompt`, a pure function): bugs first as B1, B2…, then ideas
as I1, I2…, each with app › screen, author, date and a ref (the first 8 characters of the note's
id), then the house rules and how to work. The prompt asks the IDE to end by listing the refs it
finished, so they can be closed here.
