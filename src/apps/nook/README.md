# Nook (`nook`)

Purpose: what each of us is reading, has read and wants to read, with notes and quotes. Each has their own library and can look into the other's.
Status: building (rules, database and book lookup are in; the screens come in the next PR, so nothing shows yet)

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
