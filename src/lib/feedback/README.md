# Feedback

Ideas and bug reports about any app, written from that app's Settings and read in the hub's
Feedback tab (`/feedback`). Each note keeps the app slug and the screen it is about.

## Adding it to an app
1. Mount `<FeedbackScreenTracker appSlug="<slug>" />` once in the app's shell, so a note is filed
   against the screen seen before Settings.
2. Put `<FeedbackEntry appSlug="<slug>" screens={…} />` in the app's Settings screen, with the
   app's main screens as `{ path, label }` (usually its bottom-bar tabs).

## Data
- Table `core.feedback` (RLS by household, soft delete). Until #24, notes are kept in this
  browser's local storage through `feedback.store.ts`, with sample notes on first use (ADR-0007).
- Use cases (`feedback-*.use-case.ts`) run on the `FeedbackNoteRepository` port, so swapping the
  browser store for Supabase leaves the screens unchanged.
