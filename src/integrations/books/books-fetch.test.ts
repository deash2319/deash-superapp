// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCatalogue, fetchCoverPicture, isCoverAddress } from './books-fetch'

const COVER = 'https://covers.openlibrary.org/b/id/1-L.jpg'
const fetched = vi.spyOn(globalThis, 'fetch')
afterEach(() => fetched.mockReset())

const picture = (headers = {}) =>
  new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg', ...headers } })
const moved = (location: string) => new Response(null, { status: 302, headers: { location } })

describe('fetchCatalogue', () => {
  it('says who is asking and does not wait for ever', async () => {
    fetched.mockResolvedValue(Response.json({ docs: [] }))
    expect(await fetchCatalogue('https://openlibrary.org/search.json')).toEqual({ docs: [] })
    expect(fetched.mock.calls[0]?.[1]).toMatchObject({
      headers: { 'user-agent': expect.stringContaining('deash-superapp') },
      signal: expect.any(AbortSignal),
    })
  })

  it('throws on any other answer, without the query in the message', async () => {
    fetched.mockResolvedValue(new Response('busy', { status: 503 }))
    await expect(fetchCatalogue('https://openlibrary.org/a?key=secret')).rejects.toThrow(
      /^openlibrary\.org answered 503$/,
    )
  })
})

describe('fetchCoverPicture', () => {
  it('follows Open Library on to where its pictures are kept', async () => {
    fetched
      .mockResolvedValueOnce(moved('https://archive.org/download/a.jpg'))
      .mockResolvedValueOnce(moved('https://ia800.us.archive.org/a.jpg'))
      .mockResolvedValueOnce(picture())
    expect(await fetchCoverPicture(COVER)).toEqual({ mimeType: 'image/jpeg', base64: 'AQID' })
  })

  it.each([
    'http://archive.org/a.jpg',
    'https://169.254.169.254/latest',
    'https://notarchive.org/a.jpg',
    'https://archive.org:8443/a.jpg',
  ])('does not follow it to %s', async (location) => {
    fetched.mockResolvedValueOnce(moved(location))
    await expect(fetchCoverPicture(COVER)).rejects.toThrow('somewhere else')
    expect(fetched).toHaveBeenCalledTimes(1)
  })

  it('gives up on a loop, a missing cover, a page or something huge', async () => {
    fetched.mockImplementation(async () => moved(COVER))
    await expect(fetchCoverPicture(COVER)).rejects.toThrow('too often')
    fetched.mockImplementation(async () => new Response(null, { status: 404 }))
    await expect(fetchCoverPicture(COVER)).rejects.toThrow('404')
    fetched.mockImplementation(async () => Response.json({}))
    await expect(fetchCoverPicture(COVER)).rejects.toThrow('not a picture')
    fetched.mockImplementation(async () => picture({ 'content-length': '9000000' }))
    await expect(fetchCoverPicture(COVER)).rejects.toThrow('too big')
  })

  it('never fetches an address someone typed', async () => {
    await expect(fetchCoverPicture('https://example.com/a.jpg')).rejects.toThrow('not a catalogue')
    expect(fetched).not.toHaveBeenCalled()
  })
})

it('knows the catalogues’ own addresses', () => {
  expect(isCoverAddress(COVER)).toBe(true)
  expect(isCoverAddress('https://books.google.com/books/content?id=1')).toBe(true)
  for (const wrong of [
    'http://books.google.com/a',
    'https://books.google.com.evil.com/a',
    'https://archive.org/a.jpg',
    'nonsense',
  ]) {
    expect(isCoverAddress(wrong)).toBe(false)
  }
})
