import { expect, it } from 'vitest'
import { aBook, id, THEM } from '../domain/nook-samples'
import { finishBook } from './nook-finish-book.use-case'
import { createNookKit } from './nook-test-kit'

const input = {
  bookId: id(1),
  finishedOn: '2027-01-02',
  halfStars: 7,
  line: 'Salty.',
  isHidden: true,
}

it('finishes a book at its last page, with a rating and a day read', async () => {
  const kit = createNookKit({ books: [aBook({ shelf: 'reading', page: 280 })] })
  expect(await finishBook(kit)(input)).toMatchObject({
    value: { shelf: 'finished', page: 300, finishedOn: '2027-01-02' },
  })
  expect(await kit.reviews.list()).toMatchObject([{ halfStars: 7, line: 'Salty.', isHidden: true }])
  expect(await kit.readingDays.list()).toMatchObject([{ readOn: '2027-01-02' }])
})

it('changes the same rating later, even back to none', async () => {
  const kit = createNookKit({ books: [aBook({ shelf: 'reading' })] })
  await finishBook(kit)(input)
  await finishBook(kit)({ ...input, halfStars: null, line: null, isHidden: false })
  expect(await kit.reviews.list()).toMatchObject([{ halfStars: null, line: null, isHidden: false }])
})

it('keeps no empty review', async () => {
  const kit = createNookKit({ books: [aBook({ pages: null, page: 12 })] })
  expect(await finishBook(kit)({ ...input, halfStars: null, line: ' ' })).toMatchObject({
    value: { page: 12 },
  })
  expect(await kit.reviews.list()).toEqual([])
})

it('refuses bad input and someone else’s book', async () => {
  const kit = createNookKit({ books: [aBook({ ownerId: THEM })] })
  expect(await finishBook(kit)({ ...input, halfStars: 12 })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
  expect(await finishBook(kit)(input)).toEqual({ ok: false, error: 'not-yours' })
})
