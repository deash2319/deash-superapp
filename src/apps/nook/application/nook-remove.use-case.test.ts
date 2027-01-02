import { expect, it } from 'vitest'
import { aBook, id, ME, THEM } from '../domain/nook-samples'
import { remove, restore } from './nook-remove.use-case'
import { createNookKit } from './nook-test-kit'

const note = {
  id: id(3),
  ownerId: ME,
  bookId: id(1),
  about: 'book',
  chapter: null,
  page: null,
  quote: null,
  body: 'x',
  isHidden: false,
  writtenAt: '',
} as const
const list = { id: id(4), ownerId: ME, name: 'L', colour: 'leaf' } as const

it.each([
  ['books', id(1)],
  ['notes', id(3)],
  ['lists', id(4)],
] as const)('takes away from %s and puts it back', async (kind, rowId) => {
  const kit = createNookKit({ books: [aBook()], notes: [note], lists: [list] })
  expect(await remove(kit)(kind, rowId)).toEqual({ ok: true, value: undefined })
  expect(await kit[kind].list()).toEqual([])
  expect(await restore(kit)(kind, rowId)).toEqual({ ok: true, value: undefined })
  expect(await kit[kind].list()).toHaveLength(1)
  expect(await restore(kit)(kind, rowId)).toEqual({ ok: false, error: 'not-found' })
})

it('leaves the other person’s books alone', async () => {
  const kit = createNookKit({ books: [aBook({ ownerId: THEM })] })
  expect(await remove(kit)('books', id(1))).toEqual({ ok: false, error: 'not-yours' })
})
