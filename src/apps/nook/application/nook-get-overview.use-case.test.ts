import { expect, it } from 'vitest'
import { aBook, id, ME } from '../domain/nook-samples'
import { getOverview } from './nook-get-overview.use-case'
import { createNookKit } from './nook-test-kit'

const note = (at: number, bookId: string) =>
  ({
    id: id(at),
    ownerId: ME,
    bookId,
    about: 'book',
    chapter: null,
    page: null,
    quote: null,
    body: 'x',
    isHidden: false,
    writtenAt: '',
  }) as const

it('brings every cover an address, and hides what belongs to a removed book', async () => {
  const google = 'https://books.google.com/a'
  const kit = createNookKit({
    books: [
      aBook({ id: id(1), cover: { path: '2027/a.jpg', url: null, colour: null, ink: null } }),
      aBook({ id: id(2), cover: { path: null, url: google, colour: null, ink: null } }),
      aBook({ id: id(3) }),
      aBook({ id: id(4), cover: { path: '2027/gone.jpg', url: null, colour: null, ink: null } }),
      aBook({ id: id(5) }),
    ],
    notes: [note(10, id(1)), note(11, id(5))],
  })
  await kit.covers.save('2027/a.jpg', { mimeType: 'image/jpeg', base64: 'AAAA' })
  await kit.books.softDelete(id(5))
  const overview = await getOverview(kit, ME)()
  expect(overview.books.map((book) => book.coverSrc)).toEqual([
    'data:image/jpeg;base64,AAAA',
    google,
    null,
    null,
  ])
  expect(overview.notes.map((each) => each.id)).toEqual([id(10)])
  expect(overview.personId).toBe(ME)
})
