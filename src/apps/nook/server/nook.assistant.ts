import 'server-only'
import { cache } from 'react'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { NookOverview } from '../application/nook-get-overview.use-case'
import { FORMAT_LABELS, SHELF_LABELS, SHELVES } from '../domain/nook.constants'
import { placeLabel } from '../domain/nook-book.entity'
import { yearOf, type DateKey } from '../domain/nook-day.entity'
import { onThisShelf } from '../domain/nook-library.entity'
import { noteWhere } from '../domain/nook-note.entity'
import { statsFor } from '../domain/nook-stats.entity'
import { streakOn } from '../domain/nook-streak.entity'
import { openNook } from './nook.queries'

const todayIn = ({ now, timeZone }: Pick<AssistantContext, 'now' | 'timeZone'>): DateKey =>
  wallClockIn(timeZone, now).slice(0, 10)

/** Newest first on each shelf, so a long history does not crowd out the question. */
const MOST_PER_SHELF = 60
const MOST_NOTES = 60

const stars = (halfStars: number | null | undefined) => (halfStars ? halfStars / 2 : null)

/** One person's books by shelf, this year's count and goal, and their streak. No covers or ids. */
export const summariseLibrary = (data: NookOverview, ownerId: string, today: DateKey) => {
  const books = data.books.filter((book) => book.ownerId === ownerId)
  const year = yearOf(today)
  const stats = statsFor(books, data.reviews, year)
  const shelf = (name: (typeof SHELVES)[number]) =>
    onThisShelf(books, name)
      .slice(0, MOST_PER_SHELF)
      .map((book) => {
        const review = data.reviews.find((each) => each.bookId === book.id)
        return {
          title: book.title,
          author: book.author,
          pages: book.pages,
          genre: book.genre,
          tags: book.tags,
          format: FORMAT_LABELS[book.format],
          at: name === 'want' ? null : placeLabel(book),
          finishedOn: book.finishedOn,
          stars: stars(review?.halfStars),
          line: review?.line ?? null,
        }
      })
  const days = data.readingDays.filter((day) => day.ownerId === ownerId).map((day) => day.readOn)
  return {
    shelves: Object.fromEntries(SHELVES.map((name) => [SHELF_LABELS[name], shelf(name)])),
    thisYear: {
      finished: stats.finished.length,
      goal:
        data.goals.find((goal) => goal.ownerId === ownerId && goal.year === year)?.books ?? null,
      pages: stats.pages,
      averageStars: stats.averageStars,
    },
    daysReadInARow: streakOn(days, today),
  }
}

/** One person's latest notes and quotes, each with its book and place. */
export const summariseNotes = (data: NookOverview, ownerId: string) =>
  data.notes
    .filter((note) => note.ownerId === ownerId)
    .sort((a, b) => b.writtenAt.localeCompare(a.writtenAt))
    .slice(0, MOST_NOTES)
    .map((note) => ({
      book: data.books.find((book) => book.id === note.bookId)?.title ?? null,
      where: noteWhere(note),
      quote: note.quote,
      thought: note.body,
    }))

/**
 * Both libraries, read as the person asking: the database leaves out what the other person hid
 * (ADR-0032), so nothing here has to. Read once per request.
 */
const readBoth = cache(async () => {
  const app = await openNook()
  if (!app.ok) throw new Error(`nook: read failed: ${app.error}`)
  const [data, hub] = await Promise.all([app.value.getOverview(), getHubContext()])
  const other = hub?.members.find((member) => member.id !== data.personId) ?? null
  return { data, other }
})

const forBoth = async <T extends object>(summarise: (data: NookOverview, ownerId: string) => T) => {
  const { data, other } = await readBoth()
  return {
    asker: summarise(data, data.personId),
    otherPerson: other
      ? { name: other.name || 'Partner', theirs: summarise(data, other.id) }
      : null,
  }
}

/** What the Our Hub assistant may read from Nook: both libraries, labelled, never hidden rows. */
export const createNookAssistantSource = ({
  slug,
  name,
}: {
  slug: string
  name: string
}): AssistantSource => ({
  slug,
  name,
  reads: [
    {
      id: 'nook.library',
      label: `${name}: books`,
      description:
        'The books of the person asking and of the other person, each labelled: reading now with ' +
        'page and chapter, want to read, finished with date and stars, and did not finish; books ' +
        'finished this year against the goal, and days read in a row.',
      run: async (context) => {
        const today = todayIn(context)
        return forBoth((data, ownerId) => summariseLibrary(data, ownerId, today))
      },
    },
    {
      id: 'nook.notes',
      label: `${name}: notes and quotes`,
      description:
        'The latest notes and saved quotes of the person asking, and those the other person ' +
        'shares, each with its book, chapter and page.',
      run: async () => forBoth(summariseNotes),
    },
  ],
  suggestions: ['What should I read next?', 'Which quotes did I save from my last book?'],
})
