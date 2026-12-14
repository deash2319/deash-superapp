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

## Settings
`<FeedbackEntry>` lists the app's open notes, newest first (`feedback-app-notes.tsx`, first five;
the rest are on the hub), with a button to write one and a link to every note.
