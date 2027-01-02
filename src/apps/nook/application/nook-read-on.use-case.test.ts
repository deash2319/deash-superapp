import { describe, expect, it } from 'vitest'
import { aBook, id, THEM } from '../domain/nook-samples'
import { moveBook, setProgress } from './nook-read-on.use-case'
import { createNookKit } from './nook-test-kit'

const TODAY = '2027-01-02'
const reading = aBook({ shelf: 'reading', page: 100, chapter: 5, startedOn: '2026-12-20' })

describe('setProgress', () => {
  it('saves the place and counts the day, once', async () => {
    const kit = createNookKit({ books: [reading] })
    const to = { bookId: id(1), page: 110, chapter: 5, today: TODAY }
    expect(await setProgress(kit)(to)).toMatchObject({ value: { page: 110, chapter: 5 } })
    await setProgress(kit)({ ...to, chapter: 6 })
    expect(await kit.readingDays.list()).toHaveLength(1)
  })

  it('does not count going back, or saving the same place again', async () => {
    const kit = createNookKit({ books: [reading] })
    await setProgress(kit)({ bookId: id(1), page: 90, chapter: 5, today: TODAY })
    await setProgress(kit)({ bookId: id(1), page: 90, chapter: 5, today: TODAY })
    expect(await kit.readingDays.list()).toEqual([])
  })

  it('starts a book from Want to read, and never finishes one by itself', async () => {
    const kit = createNookKit({ books: [aBook()] })
    expect(
      await setProgress(kit)({ bookId: id(1), page: 300, chapter: 0, today: TODAY }),
    ).toMatchObject({
      value: { shelf: 'reading', startedOn: TODAY, page: 300 },
    })
  })

  it('refuses a page past the end and someone else’s book', async () => {
    const past = { bookId: id(1), page: 301, chapter: 0, today: TODAY }
    expect(await setProgress(createNookKit({ books: [reading] }))(past)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    const theirs = createNookKit({ books: [aBook({ ownerId: THEM })] })
    expect(await setProgress(theirs)({ ...past, page: 3 })).toEqual({
      ok: false,
      error: 'not-yours',
    })
    expect(await setProgress(theirs)({ ...past, page: -1 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})

describe('moveBook', () => {
  it('moves a book without counting a day read', async () => {
    const kit = createNookKit({ books: [reading] })
    expect(await moveBook(kit)({ bookId: id(1), shelf: 'stopped', today: TODAY })).toMatchObject({
      value: { shelf: 'stopped', page: 100 },
    })
    expect(await kit.readingDays.list()).toEqual([])
  })

  it('leaves finishing to its own step, and other people’s books alone', async () => {
    const kit = createNookKit({ books: [aBook({ ownerId: THEM })] })
    const finish = { bookId: id(1), shelf: 'finished', today: TODAY } as never
    expect(await moveBook(kit)(finish)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await moveBook(kit)({ bookId: id(1), shelf: 'want', today: TODAY })).toEqual({
      ok: false,
      error: 'not-yours',
    })
  })
})
