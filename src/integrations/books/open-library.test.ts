// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'
import { fetchCatalogue } from './books-fetch'
import { openLibraryCovers, searchOpenLibrary } from './open-library'

vi.mock('./books-fetch', () => ({ fetchCatalogue: vi.fn() }))
beforeEach(() => vi.mocked(fetchCatalogue).mockReset())

it('reads search results, leaving out what is missing or odd', async () => {
  vi.mocked(fetchCatalogue).mockResolvedValue({
    docs: [
      {
        key: '/works/OL1W',
        title: 'Tidewater',
        author_name: ['R. Lane', 'B. Two', 'C. Three'],
        cover_i: 42,
        number_of_pages_median: 300,
        first_publish_year: 2020,
        subject: ['Fiction'],
      },
      { key: '/works/OL2W', title: 'Bare', cover_i: -1 },
    ],
  })
  expect(await searchOpenLibrary('tide & co')).toEqual([
    {
      key: '/works/OL1W',
      title: 'Tidewater',
      author: 'R. Lane and B. Two',
      pages: 300,
      subjects: ['Fiction'],
      year: 2020,
      thumbnail: 'https://covers.openlibrary.org/b/id/42-M.jpg',
    },
    {
      key: '/works/OL2W',
      title: 'Bare',
      author: null,
      pages: null,
      subjects: [],
      year: null,
      thumbnail: null,
    },
  ])
  expect(vi.mocked(fetchCatalogue).mock.calls[0]?.[0]).toContain('q=tide+%26+co')
})

it('gives the front cover of each edition, English and newest first', async () => {
  vi.mocked(fetchCatalogue).mockResolvedValue({
    entries: [
      { covers: [1], publish_date: '1999', languages: [{ key: '/languages/eng' }] },
      { covers: [2], publish_date: 'March 2024', languages: [{ key: '/languages/fre' }] },
      {
        covers: [3, 33],
        publish_date: '5 May 2021',
        number_of_pages: 384,
        physical_format: 'Mass Market Paperback',
      },
      { covers: [-1] },
      { title: 'No cover' },
    ],
  })
  const covers = await openLibraryCovers('/works/OL1W')
  expect(covers.map((cover) => cover.url.match(/id\/(\d+)-L/)?.[1])).toEqual(['3', '1', '2'])
  expect(covers[0]).toMatchObject({ pages: 384, year: 2021, binding: 'Paperback' })
})

it('asks for nothing but a work', async () => {
  expect(await openLibraryCovers('/../admin')).toEqual([])
  expect(fetchCatalogue).not.toHaveBeenCalled()
})
