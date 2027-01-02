import { expect, it } from 'vitest'
import { createMockLookup, drawCover } from './nook-cover.mocks'

const lookup = createMockLookup()

it('draws a cover with its title, safely', () => {
  const [, svg = ''] = drawCover({
    title: 'Salt & Sea',
    colour: '#0f5a5e',
    ink: '#f7efdb',
    motif: 'moon',
  }).split('base64,')
  expect(atob(svg)).toContain('Salt &amp; Sea')
})

it('finds made-up books and their covers, as the real lookup would', async () => {
  const found = await lookup.searchBooks('GLASS')
  const books = found.ok ? found.value : []
  expect(books.map((book) => book.title)).toEqual(['The Glass Harbour', 'Glass Houses'])
  const covers = await lookup.findCovers({ title: 'The Glass Harbour' })
  expect(covers.ok && covers.value).toHaveLength(4)
  expect(await lookup.findCovers({ title: 'Unknown' })).toEqual({ ok: true, value: [] })
  expect(await lookup.loadCover(books[0]?.thumbnail ?? '')).toMatchObject({
    ok: true,
    value: { mimeType: 'image/svg+xml' },
  })
  expect(await lookup.loadCover('https://x.y')).toEqual({ ok: false, error: 'lookup-failed' })
})
