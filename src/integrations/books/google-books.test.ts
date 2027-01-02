// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import { fetchCatalogue } from './books-fetch'
import { googleCovers, searchGoogleBooks } from './google-books'

vi.mock('./books-fetch', () => ({ fetchCatalogue: vi.fn() }))

const volume = (title: string, thumbnail?: string) => ({
  volumeInfo: {
    title,
    authors: ['R. Lane'],
    pageCount: 300,
    publishedDate: '2024-05-01',
    categories: ['Fiction / Romance / General'],
    imageLinks: thumbnail ? { thumbnail } : undefined,
  },
})
const PICTURE = 'http://books.google.com/books/content?id=1&edge=curl'

beforeEach(() => {
  vi.mocked(fetchCatalogue).mockResolvedValue({
    items: [
      volume('Tidewater', PICTURE),
      volume('Summary of Tidewater', PICTURE),
      volume('Tidewater: A Novel', 'http://elsewhere.example/a.jpg'),
      volume('Tidewater: The Sequel'),
    ],
  })
})

it('searches, with a tidy link to the cover', async () => {
  expect((await searchGoogleBooks('tide', 'k'))[0]).toEqual({
    key: null,
    title: 'Tidewater',
    author: 'R. Lane',
    pages: 300,
    year: 2024,
    subjects: ['Fiction / Romance / General'],
    thumbnail: 'https://books.google.com/books/content?id=1',
  })
})

it('gives covers of the book itself, not of books about it', async () => {
  const covers = await googleCovers({ title: 'Tidewater', author: 'R. Lane and B. Two' }, 'k')
  expect(covers).toHaveLength(1)
  expect(covers[0]).toMatchObject({ pages: 300, year: 2024 })
  const asked = new URL(vi.mocked(fetchCatalogue).mock.lastCall?.[0] ?? '')
  expect(asked.searchParams.get('q')).toBe('intitle:"Tidewater" inauthor:"R. Lane"')
})

it('is fine with no results', async () => {
  vi.mocked(fetchCatalogue).mockResolvedValue({ totalItems: 0 })
  expect(await searchGoogleBooks('zzz', 'k')).toEqual([])
})
