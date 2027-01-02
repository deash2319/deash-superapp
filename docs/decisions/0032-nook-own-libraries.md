# ADR-0032: In Nook the other person reads your library, and only you write in it

Date: 2027-01-02 · Status: proposed

Context: Nook is a book app for both of us. Each has a library of their own, and can see what the other is reading (Deon, 2 Jan). Ratings and notes are shared, with a private switch on each. Until now a row was either the household's, which both of us may change (most apps), or private to one of us (ADR-0008). Covers and book details also come from outside, so the same PR settles where from, and what we keep.

Options for who may do what:

- A) Household rows, as in most apps, with "yours" and "theirs" kept apart by the screens. One wrong call and a progress button moves the other person's bookmark.
- B) Every row has an owner. The household reads, and the database lets only the owner write.
- C) Private rows (ADR-0008), with a copy of what is shared. Two versions of each book, which drift.

Decision: B.

- **Hiding:** a hidden rating or note, or one that was deleted, never leaves the database for anyone but its owner: the row-level policy refuses it, not the screen. Row-level security cannot hide one column, so ratings are a table of their own (`nook.reviews`) and not columns of `nook.books`.
- **Nothing says something is hidden.** The app does not show "1 private note" to the other person. It could not: it never receives them.
- **The same book twice is two rows.** "Add to my Want to read" copies its details and cover. What one of us corrects does not change the other's.
- **Our Hub Ask** reads as the asker, so it follows the same rule: both libraries, and never the other person's hidden ratings and notes (ADR-0013).
- **Where books come from:** Open Library first, which is open and needs no key. Google Books fills in when it has few, if `GOOGLE_BOOKS_API_KEY` is set. Both are in `src/integrations/books`, on the server. Only a title, an author or what was typed in the search box is sent.
- **Covers:** the one picked from Open Library is copied, small, into our private bucket, so the shelf loads fast and does not lean on a free service. A Google cover is not copied, because its API terms limit keeping copies; the book keeps the link, and the database accepts links to Google Books alone. Our server fetches pictures only from those two, never from an address someone typed.

Consequences: a hidden note stays hidden even from a mistake in the app, and `supabase/tests/nook` proves it. Neither of us can fix a typo in the other's library. If a book club or shared shelf is ever wanted, it needs tables of its own. A Google cover disappears if Google drops it; the book then shows its spine colours and title.
