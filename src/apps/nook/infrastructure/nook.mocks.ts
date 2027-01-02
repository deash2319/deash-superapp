/**
 * A made-up library for local work and tests, when no database is set up. Every book, writer and
 * line here is invented. It stands in for the database, so it lives with the other
 * outside-world code (ADR-0007).
 */
import { addDaysToKey, toDateKey, yearOf, type DateKey } from '../domain/nook-day.entity'
import type { Book } from '../domain/nook-book.entity'
import type { Goal } from '../domain/nook-goal.entity'
import type { BookList, ListBook } from '../domain/nook-list.entity'
import type { Note } from '../domain/nook-note.entity'
import type { Review } from '../domain/nook-review.entity'
import type { ReadingDay } from '../domain/nook-streak.entity'
import { drawCover, type Motif } from './nook-cover.mocks'

const uuid = (kind: number, at: number) =>
  `00000000-0000-4000-8${String(kind).padStart(3, '0')}-${String(at).padStart(12, '0')}`

/** Who is using the sample library, and the other person in it. */
export const MOCK_PERSON_ID = uuid(0, 1)
export const MOCK_OTHER_ID = uuid(0, 2)
export const MOCK_OTHER_NAME = 'Sam'

const bookId = (at: number) => uuid(1, at)

type Sample = Pick<Book, 'title' | 'shelf'> &
  Partial<Omit<Book, 'cover'>> & { colour: string; ink: string; motif?: Motif }

const book = (at: number, today: DateKey, { colour, ink, motif, ...sample }: Sample): Book => ({
  id: bookId(at),
  ownerId: MOCK_PERSON_ID,
  author: null,
  pages: 300,
  genre: 'Fiction',
  format: 'paper',
  page: 0,
  chapter: 0,
  startedOn: null,
  finishedOn: null,
  tags: [],
  // One has no picture, to show the plain cover.
  cover: {
    path: null,
    url: motif ? drawCover({ title: sample.title, colour, ink, motif }) : null,
    colour,
    ink,
  },
  addedAt: `${addDaysToKey(today, -60 + at)}T04:00:00.000Z`,
  ...sample,
})

/** The sample library, dated from `now` so the streak and this year's goal have something in them. */
export const createNookMocks = (now: Date) => {
  const today = toDateKey(now)
  const ago = (days: number) => addDaysToKey(today, -days)
  const books: Book[] = [
    book(1, today, {
      title: 'The Salt Orchard',
      motif: 'suns',
      author: 'Mara Ellin',
      pages: 320,
      shelf: 'reading',
      page: 142,
      chapter: 8,
      startedOn: ago(9),
      format: 'kobo',
      genre: 'Romance',
      tags: ['cosy', 'family secrets'],
      colour: '#0f5a5e',
      ink: '#f7efdb',
    }),
    book(2, today, {
      title: 'Nine Letters Home',
      motif: 'bands',
      author: 'Ines Park',
      pages: 412,
      shelf: 'want',
      colour: '#f4efe2',
      ink: '#22304f',
    }),
    book(3, today, {
      title: 'Greenhouse Rules',
      motif: 'leaves',
      author: 'D. Abara',
      pages: 384,
      shelf: 'want',
      colour: '#2f6b3f',
      ink: '#d7e6c9',
    }),
    book(4, today, {
      title: 'Cold Kitchen',
      motif: 'moon',
      author: 'M. Sato',
      pages: 268,
      shelf: 'want',
      genre: 'Memoir',
      colour: '#f5b8c4',
      ink: '#b3202c',
    }),
    book(5, today, {
      title: 'Tidewater',
      motif: 'waves',
      author: 'R. Lane',
      pages: 300,
      shelf: 'finished',
      page: 300,
      finishedOn: ago(2),
      genre: 'Romance',
      colour: '#a63f63',
      ink: '#ffe3d4',
    }),
    book(6, today, {
      title: 'The Understudy',
      motif: 'bands',
      author: 'Tess Holm',
      pages: 346,
      shelf: 'finished',
      page: 346,
      finishedOn: ago(1),
      genre: 'Mystery',
      format: 'kobo',
      tags: ['cosy'],
      colour: '#8a1522',
      ink: '#f7e7bd',
    }),
    book(7, today, {
      title: 'Paper Moons',
      motif: 'moon',
      author: 'J. Okafor',
      pages: 280,
      shelf: 'stopped',
      page: 60,
      colour: '#1c2147',
      ink: '#f3e6c4',
    }),
    book(8, today, {
      ownerId: MOCK_OTHER_ID,
      title: 'Small Hours',
      motif: 'grid',
      author: 'Lena Voss',
      pages: 240,
      shelf: 'reading',
      page: 60,
      chapter: 4,
      startedOn: ago(3),
      genre: 'Thriller',
      colour: '#22262e',
      ink: '#ffd34e',
    }),
    book(9, today, {
      ownerId: MOCK_OTHER_ID,
      title: 'Tidewater',
      motif: 'waves',
      author: 'R. Lane',
      shelf: 'want',
      colour: '#a63f63',
      ink: '#ffe3d4',
    }),
    book(10, today, {
      ownerId: MOCK_OTHER_ID,
      title: 'The Last Lighthouse',
      motif: 'waves',
      author: 'Piet Moor',
      pages: 198,
      shelf: 'finished',
      page: 198,
      finishedOn: ago(4),
      colour: '#b9cfe8',
      ink: '#25405f',
    }),
  ]
  const reviews: Review[] = [
    {
      id: uuid(2, 1),
      ownerId: MOCK_PERSON_ID,
      bookId: bookId(5),
      halfStars: 8,
      line: 'Salty, slow, worth it.',
      isHidden: false,
    },
    {
      id: uuid(2, 2),
      ownerId: MOCK_PERSON_ID,
      bookId: bookId(6),
      halfStars: 7,
      line: null,
      isHidden: true,
    },
    {
      id: uuid(2, 3),
      ownerId: MOCK_OTHER_ID,
      bookId: bookId(10),
      halfStars: 9,
      line: 'Read it in one go.',
      isHidden: false,
    },
  ]
  const note = (at: number, rest: Partial<Note> & Pick<Note, 'bookId' | 'about'>): Note => ({
    id: uuid(3, at),
    ownerId: MOCK_PERSON_ID,
    chapter: null,
    page: null,
    quote: null,
    body: null,
    isHidden: false,
    writtenAt: `${ago(8 - at)}T12:00:00.000Z`,
    ...rest,
  })
  const notes: Note[] = [
    note(1, {
      bookId: bookId(1),
      about: 'line',
      chapter: 2,
      page: 38,
      body: 'Is the brother lying?',
    }),
    note(2, {
      bookId: bookId(1),
      about: 'chapter',
      chapter: 7,
      body: 'That ending! I need to talk about it.',
      isHidden: true,
    }),
    note(3, {
      bookId: bookId(1),
      about: 'line',
      chapter: 8,
      page: 140,
      quote: 'She counted the trees twice, and got a different sea each time.',
    }),
    note(4, {
      bookId: bookId(5),
      about: 'line',
      page: 201,
      quote: 'Nobody drowns on purpose on a Tuesday.',
    }),
    note(5, {
      ownerId: MOCK_OTHER_ID,
      bookId: bookId(8),
      about: 'line',
      page: 12,
      quote: 'At three in the morning every window is a question.',
      body: 'Yes.',
    }),
  ]
  const lists: BookList[] = [
    { id: uuid(4, 1), ownerId: MOCK_PERSON_ID, name: 'Holiday reads', colour: 'leaf' },
    { id: uuid(4, 2), ownerId: MOCK_PERSON_ID, name: 'Made me cry', colour: 'rose' },
  ]
  const on = (at: number, list: number, onIt: number): ListBook => ({
    id: uuid(5, at),
    ownerId: MOCK_PERSON_ID,
    listId: uuid(4, list),
    bookId: bookId(onIt),
  })
  const listBooks = [on(1, 1, 3), on(2, 1, 4), on(3, 2, 5)]
  const goals: Goal[] = [
    { id: uuid(6, 1), ownerId: MOCK_PERSON_ID, year: yearOf(today), books: 15 },
    { id: uuid(6, 2), ownerId: MOCK_OTHER_ID, year: yearOf(today), books: 8 },
  ]
  const readingDays: ReadingDay[] = [
    ...[1, 2, 3, 4, 5, 6].map((days) => ({ ownerId: MOCK_PERSON_ID, readOn: ago(days) })),
    { ownerId: MOCK_OTHER_ID, readOn: ago(1) },
  ]
  return { books, reviews, notes, lists, listBooks, goals, readingDays }
}
