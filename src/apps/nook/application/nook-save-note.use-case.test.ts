import { expect, it } from 'vitest'
import { aBook, id, ME, THEM } from '../domain/nook-samples'
import { saveNote } from './nook-save-note.use-case'
import { createNookKit, newId } from './nook-test-kit'

const draft = {
  about: 'line',
  chapter: 8,
  page: 140,
  quote: 'A line',
  body: null,
  isHidden: false,
} as const

it('writes a note, then changes it without moving it in time', async () => {
  const kit = createNookKit({ books: [aBook()] })
  const first = await saveNote(kit)({ id: null, bookId: id(1), draft })
  expect(first).toMatchObject({ ok: true, value: { id: newId(1), ownerId: ME, quote: 'A line' } })
  const later = { ...kit, now: () => new Date('2027-02-01T00:00:00.000Z') }
  expect(
    await saveNote(later)({ id: newId(1), bookId: id(1), draft: { ...draft, isHidden: true } }),
  ).toMatchObject({
    value: { isHidden: true, writtenAt: '2027-01-02T04:00:00.000Z' },
  })
  expect(await kit.notes.list()).toHaveLength(1)
})

it('refuses an empty note, a missing one and someone else’s book', async () => {
  const kit = createNookKit({ books: [aBook(), aBook({ id: id(2), ownerId: THEM })] })
  expect(
    await saveNote(kit)({ id: null, bookId: id(1), draft: { ...draft, quote: null } }),
  ).toEqual({ ok: false, error: 'invalid-input' })
  expect(await saveNote(kit)({ id: id(7), bookId: id(1), draft })).toEqual({
    ok: false,
    error: 'not-found',
  })
  expect(await saveNote(kit)({ id: null, bookId: id(2), draft })).toEqual({
    ok: false,
    error: 'not-yours',
  })
})
