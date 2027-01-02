import { expect, it } from 'vitest'
import { aBook, id, ME, THEM } from '../domain/nook-samples'
import { copyBook } from './nook-copy-book.use-case'
import { createNookKit } from './nook-test-kit'

const theirs = aBook({
  id: id(2),
  ownerId: THEM,
  shelf: 'finished',
  page: 300,
  finishedOn: '2027-01-01',
  tags: ['sad'],
})

it('puts their book on your Want to read as a book of its own', async () => {
  const kit = createNookKit({ books: [theirs] })
  expect(await copyBook(kit)(id(2))).toMatchObject({
    ok: true,
    value: { ownerId: ME, shelf: 'want', page: 0, finishedOn: null, tags: [], title: 'Tidewater' },
  })
  expect(await kit.books.findById(id(2))).toEqual(theirs)
})

it('says when you have it already, or it is gone', async () => {
  const kit = createNookKit({ books: [theirs, aBook()] })
  expect(await copyBook(kit)(id(2))).toEqual({ ok: false, error: 'already-yours' })
  expect(await copyBook(kit)(id(9))).toEqual({ ok: false, error: 'not-found' })
})
