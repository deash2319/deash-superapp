import { expect, it } from 'vitest'
import { aBook, id, ME, THEM } from '../domain/nook-samples'
import { findOwn } from './nook-find-own'
import { createNookKit } from './nook-test-kit'

it('gives your own row, and says why not otherwise', async () => {
  const { books } = createNookKit({ books: [aBook(), aBook({ id: id(2), ownerId: THEM })] })
  expect(await findOwn(books, id(1), ME)).toMatchObject({ ok: true })
  expect(await findOwn(books, id(2), ME)).toEqual({ ok: false, error: 'not-yours' })
  expect(await findOwn(books, id(3), ME)).toEqual({ ok: false, error: 'not-found' })
})
