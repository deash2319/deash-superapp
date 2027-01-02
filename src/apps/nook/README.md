# Nook (`nook`)

Purpose: what each of us is reading, has read and wants to read, with notes and quotes. Each has their own library and can look into the other's.
Status: beta (built, not yet deployed)

## Whose is what (ADR-0032)

Every row has an owner. The other person can read your books, lists, goal, reading days, ratings and notes; only you can change them. A rating or note marked private is refused to them by the database itself. The same book in both libraries is two rows.

## Domain and data

Rules live in `domain/`, each in a file of its own: books and where you are in them, notes, reviews, lists, the yearly goal, the streak, stats, a genre from a catalogue's messy subjects, colours read from a cover, a spine's size, and searching, filtering and sorting.

| Table | Holds |
|---|---|
| `books` | title, author, pages, genre, format (Kobo or paper), shelf, page, chapter, dates, tags, the cover and its two colours |
| `reviews` | half stars (1 to 10), a line about the book, private or not; one per book |
| `notes` | on the whole book, a chapter or a line; chapter, page, quoted line, words, private or not |
| `lists`, `list_books` | your own lists, each with a colour |
| `reading_days` | one row for each day you read |
| `goals` | books to finish in a year |

Things worth knowing:

- **Chapters are counted beside pages.** "+1 chapter" does not move the page, because nobody knows how long a chapter is.
- **A day counts as read** when the page or chapter moves forward, or a book is finished. Going back to fix a mistake does not. The streak holds until the end of the next day.
- **The last page does not finish a book.** It offers Finish, which asks for the day and a rating.
- **Starting a finished book again** begins at page 0 and keeps its rating and notes.

## Finding books and covers

`src/integrations/books` asks Open Library, then Google Books when it finds fewer than five and `GOOGLE_BOOKS_API_KEY` is set. It works without the key. One of the two being down does not stop the other.

A cover's colours are read on the phone (`nook-cover-colour.entity.ts`): its main colour, and a second of its own that reads on it. Those two draw the spine and the book's page, and are moved lighter or darker until words on them are easy to read (4.5 to 1).

## Screens

From Deon's picks of 2 Jan: white space, a serif (Newsreader) with Hanken Grotesk, covers and no boxes. The bottom bar has Library, Stats and the other person's name; on a laptop the sidebar also lists Quotes and Settings.

| Address | Screen |
|---|---|
| `/nook` | Library: the book being read, shelves, lists, the latest quote. Covers, or a shelf of spines; the choice stays on the device. Wide on a laptop |
| `/nook/add` | Find a book, pick its cover, choose a shelf. Or type it in; or add a photo, a link or a plain cover |
| `/nook/books/[bookId]` | The book in its cover's colours: a saved line, your place, notes in a list or along the page edge. The other person's has "Add to my Want to read" |
| `/nook/books/[bookId]/finish` | The day, half stars, a line, and who can see them; also changes a rating |
| `/nook/books/[bookId]/cover` | Another cover |
| `/nook/shelf/[shelf]`, `/nook/lists/[listId]` | One shelf, every book (`all`, which the search icon opens) or a list; search, one sort and one Filter button |
| `/nook/quotes` | Every line you saved, each in its book's colours |
| `/nook/stats` | This year against the goal, the pile of finished books, pages, rating, streak, months, genres; earlier years and all time |
| `/nook/theirs`, `/nook/theirs/[shelf]` | The other person's library |
| `/nook/settings` | Feedback, where books come from, and sample data when there is no database |

- **Colours from a book are data**, so `NookLook` sets them as tokens (`--nook-cover`, `--nook-cover-ink`, `--primary`) and not the theme. Everything inside follows, sheets included. Your pages wear the book you are reading, and the other person's wear theirs.
- **Changes show at once** and save behind (`NookStore`); a failed save goes back to what was saved. The other person's reading is read again when you come back to the app.
- **Adding never waits for a cover.** If it is still on its way, the book is saved first and the cover follows (`use-nook-late-cover.hook.ts`).
- **A pasted link** works only when that site lets browsers read its pictures. Nook's server never opens it.

## Our Hub Ask

`nook.library` (both people's shelves, the year and the streak) and `nook.notes` (notes and quotes), each labelled. It reads as the asker, so the other person's private ratings and notes never reach it.
