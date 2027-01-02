import { expect, it } from 'vitest'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import {
  createMockNookContainer,
  createSupabaseNookContainer,
  MOCK_PERSON_ID,
} from './nook.container'

const now = new Date('2027-06-15T04:00:00Z')
const today = '2027-06-15'

it('runs every use case on the same library', async () => {
  const app = createMockNookContainer('empty', now)
  const added = await app.saveBook({
    id: null,
    draft: { title: 'New', author: null, pages: 100, genre: null, format: 'paper', tags: [] },
    today,
  })
  if (!added.ok) throw new Error(added.error)
  const bookId = added.value.id
  await app.setProgress({ bookId, page: 50, chapter: 2, today })
  const list = await app.saveList({ id: null, draft: { name: 'L', colour: 'leaf' } })
  await app.setBookLists({ bookId, listIds: list.ok ? [list.value.id] : [] })
  await app.saveNote({
    id: null,
    bookId,
    draft: { about: 'book', chapter: null, page: null, quote: null, body: 'Hi', isHidden: false },
  })
  await app.finishBook({ bookId, finishedOn: today, halfStars: 8, line: null, isHidden: false })
  await app.saveGoal({ year: 2027, books: 10 })
  const overview = await app.getOverview()
  expect(overview).toMatchObject({
    personId: MOCK_PERSON_ID,
    books: [{ title: 'New', shelf: 'finished', page: 100 }],
    reviews: [{ halfStars: 8 }],
    notes: [{ body: 'Hi' }],
    listBooks: [{ bookId }],
    goals: [{ books: 10 }],
    readingDays: [{ readOn: today }],
  })
})

it('starts with a sample library when asked', async () => {
  const { books } = await createMockNookContainer('sample', now).getOverview()
  expect(books.length).toBeGreaterThan(5)
})

it('reads every table of the signed-in household', async () => {
  const fake = createSupabaseFake()
  const app = createSupabaseNookContainer({ client: fake.client, householdId: 'h1', userId: 'u1' })
  expect(await app.getOverview()).toMatchObject({ personId: 'u1', books: [] })
  expect(fake.queries.map((query) => `${query.schema}.${query.table}`).sort()).toEqual([
    'nook.books',
    'nook.goals',
    'nook.list_books',
    'nook.lists',
    'nook.notes',
    'nook.reading_days',
    'nook.reviews',
  ])
})
