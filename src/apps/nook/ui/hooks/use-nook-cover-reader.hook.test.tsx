import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderNook } from '../nook-test-kit'
import { PLAIN_COVER } from '../../domain/nook-cover-colour.entity'
import { useNookCoverReader } from './use-nook-cover-reader.hook'
import type { NookClient } from './use-nook-store.hook'

/** A picture that loads at once, unless its address says otherwise; jsdom loads none. */
class FakeImage {
  onload?: () => void
  onerror?: () => void
  naturalWidth = 200
  naturalHeight = 300
  crossOrigin = ''
  set src(address: string) {
    queueMicrotask(() => (address.includes('bad') ? this.onerror?.() : this.onload?.()))
  }
}

const TEAL = [15, 90, 94, 255]

beforeEach(() => {
  vi.stubGlobal('Image', FakeImage)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
    getImageData: () => ({ data: Array.from({ length: 50 }, () => TEAL).flat() }),
  } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AAAA')
  URL.createObjectURL = vi.fn(() => 'blob:photo')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const open = async (client?: Partial<NookClient>) => {
  const held: { reader?: ReturnType<typeof useNookCoverReader> } = {}
  const Probe = ({
    onReady,
  }: {
    onReady: (reader: ReturnType<typeof useNookCoverReader>) => void
  }) => {
    onReady(useNookCoverReader())
    return null
  }
  await renderNook(<Probe onReady={(reader) => (held.reader = reader)} />, { client })
  if (!held.reader) throw new Error('no reader')
  return held.reader
}
const picture = async () => ({
  ok: true as const,
  value: { mimeType: 'image/jpeg', base64: 'BBBB' },
})
const down = async () => ({ ok: false as const, error: 'lookup-failed' as const })
const KEPT = {
  input: { kind: 'photo', photo: { mimeType: 'image/jpeg', base64: 'AAAA' }, colour: '#0f5a5e' },
  colours: { colour: '#0f5a5e' },
}

it('keeps a copy of an Open Library cover, with its colours', async () => {
  const reader = await open({ loadCover: picture })
  expect(
    await reader.fromCatalogue({ url: 'https://covers.openlibrary.org/b/id/1-L.jpg' }),
  ).toMatchObject(KEPT)
})

it('keeps only the link of a Google cover, even when its colours cannot be read', async () => {
  const url = 'https://books.google.com/books/content?id=1'
  const withColours = await open({ loadCover: picture })
  expect(await withColours.fromCatalogue({ url })).toMatchObject({
    input: { kind: 'link', url, colour: '#0f5a5e' },
    src: url,
  })
  const without = await open({ loadCover: down })
  expect(await without.fromCatalogue({ url })).toMatchObject({
    input: { kind: 'link' },
    colours: PLAIN_COVER,
  })
})

it('gives nothing when an Open Library cover cannot be fetched', async () => {
  const reader = await open({ loadCover: down })
  expect(
    await reader.fromCatalogue({ url: 'https://covers.openlibrary.org/b/id/1-L.jpg' }),
  ).toBeNull()
})

it('reads a photo and lets go of it', async () => {
  const reader = await open()
  expect(await reader.fromFile(new File(['x'], 'a.jpg'))).toMatchObject(KEPT)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo')
})

it('opens only secure links, and says when a site refuses', async () => {
  const reader = await open()
  expect(await reader.fromLink(' https://example.com/a.jpg ')).toMatchObject(KEPT)
  expect(await reader.fromLink('http://example.com/a.jpg')).toBeNull()
  expect(await reader.fromLink('https://example.com/bad.jpg')).toBeNull()
})
