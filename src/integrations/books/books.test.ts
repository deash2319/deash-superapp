// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findCatalogueCovers, searchCatalogues } from './books'
import { googleCovers, searchGoogleBooks } from './google-books'
import { openLibraryCovers, searchOpenLibrary } from './open-library'

vi.mock('./open-library', () => ({ searchOpenLibrary: vi.fn(), openLibraryCovers: vi.fn() }))
vi.mock('./google-books', () => ({ searchGoogleBooks: vi.fn(), googleCovers: vi.fn() }))

const book = (title: string, key: string | null = null) => ({
  key,
  title,
  author: null,
  pages: null,
  subjects: [],
  year: null,
  thumbnail: null,
})
const cover = (url: string) => ({ url, thumbnail: url, pages: null, year: null, binding: null })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubEnv('GOOGLE_BOOKS_API_KEY', 'k')
  vi.mocked(searchOpenLibrary).mockResolvedValue([book('A', '/works/OL1W')])
  vi.mocked(searchGoogleBooks).mockResolvedValue([book('B')])
  vi.mocked(openLibraryCovers).mockResolvedValue([cover('1')])
  vi.mocked(googleCovers).mockResolvedValue([cover('2')])
})
afterEach(() => vi.unstubAllEnvs())

describe('searchCatalogues', () => {
  it('adds Google’s after Open Library’s when there are few', async () => {
    expect(await searchCatalogues('x')).toMatchObject({ value: [{ title: 'A' }, { title: 'B' }] })
  })

  it('works on Open Library alone without a key', async () => {
    vi.stubEnv('GOOGLE_BOOKS_API_KEY', '')
    expect(await searchCatalogues('x')).toMatchObject({ value: [{ title: 'A' }] })
    vi.mocked(searchOpenLibrary).mockRejectedValue(new Error('down'))
    expect(await searchCatalogues('x')).toEqual({ ok: false, error: 'failed' })
    expect(searchGoogleBooks).not.toHaveBeenCalled()
  })

  it('carries on with the other one when one is down', async () => {
    vi.mocked(searchOpenLibrary).mockRejectedValue(new Error('down'))
    expect(await searchCatalogues('x')).toMatchObject({ ok: true, value: [{ title: 'B' }] })
  })
})

describe('findCatalogueCovers', () => {
  it('asks for the work’s editions, then Google', async () => {
    expect(
      await findCatalogueCovers({ title: 'A', author: null, key: '/works/OL9W' }),
    ).toMatchObject({
      value: [{ url: '1' }, { url: '2' }],
    })
    expect(openLibraryCovers).toHaveBeenCalledWith('/works/OL9W')
  })

  it('looks the work up first when its key is not known', async () => {
    await findCatalogueCovers({ title: 'A', author: 'R', key: null })
    expect(searchOpenLibrary).toHaveBeenCalledWith('A R')
    expect(openLibraryCovers).toHaveBeenCalledWith('/works/OL1W')
  })

  it('leaves Google alone when there are enough', async () => {
    vi.mocked(openLibraryCovers).mockResolvedValue(['1', '2', '3', '4', '5'].map(cover))
    await findCatalogueCovers({ title: 'A', author: null, key: '/works/OL9W' })
    expect(googleCovers).not.toHaveBeenCalled()
  })
})
