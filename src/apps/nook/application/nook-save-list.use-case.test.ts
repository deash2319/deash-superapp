import { expect, it } from 'vitest'
import type { BookList } from '../domain/nook-list.entity'
import { aBook, id, ME, THEM } from '../domain/nook-samples'
import { saveList, setBookLists } from './nook-save-list.use-case'
import { createNookKit, newId } from './nook-test-kit'

const list = (at: number, ownerId = ME): BookList => ({
  id: id(at),
  ownerId,
  name: `L${at}`,
  colour: 'leaf',
})

it('makes a list and renames it', async () => {
  const kit = createNookKit()
  expect(
    await saveList(kit)({ id: null, draft: { name: 'Holiday', colour: 'sun' } }),
  ).toMatchObject({ value: { id: newId(1) } })
  await saveList(kit)({ id: newId(1), draft: { name: 'Beach', colour: 'sea' } })
  expect(await kit.lists.list()).toMatchObject([{ name: 'Beach', colour: 'sea' }])
  expect(await saveList(kit)({ id: id(5), draft: { name: 'X', colour: 'sea' } })).toEqual({
    ok: false,
    error: 'not-found',
  })
  expect(await saveList(kit)({ id: null, draft: { name: ' ', colour: 'sea' } })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
})

it('puts a book on exactly the lists asked for', async () => {
  const kit = createNookKit({ books: [aBook()], lists: [list(10), list(11), list(12)] })
  await setBookLists(kit)({ bookId: id(1), listIds: [id(10), id(11)] })
  await setBookLists(kit)({ bookId: id(1), listIds: [id(11), id(12)] })
  expect((await kit.listBooks.list()).map((entry) => entry.listId)).toEqual([id(11), id(12)])
})

it('refuses lists and books that are not yours', async () => {
  const kit = createNookKit({
    books: [aBook(), aBook({ id: id(2), ownerId: THEM })],
    lists: [list(10, THEM)],
  })
  expect(await setBookLists(kit)({ bookId: id(1), listIds: [id(10)] })).toEqual({
    ok: false,
    error: 'not-found',
  })
  expect(await setBookLists(kit)({ bookId: id(2), listIds: [] })).toEqual({
    ok: false,
    error: 'not-yours',
  })
  expect(await setBookLists(kit)({ bookId: 'x', listIds: [] })).toEqual({
    ok: false,
    error: 'invalid-input',
  })
})
