import { describe, expect, it } from 'vitest'
import { inBookOrder, noteDraftSchema, noteWhere, quotesIn, type Note } from './nook-note.entity'
import { id, ME } from './nook-samples'

const draft = {
  about: 'line',
  chapter: 8,
  page: 140,
  quote: 'A line',
  body: '',
  isHidden: false,
} as const

const note = (at: number, changes: Partial<Note>): Note => ({
  id: id(at),
  ownerId: ME,
  bookId: id(1),
  about: 'line',
  chapter: null,
  page: null,
  quote: null,
  body: 'x',
  isHidden: false,
  writtenAt: `2027-01-0${at}T00:00:00.000Z`,
  ...changes,
})

describe('noteDraftSchema', () => {
  it('keeps what belongs to the kind of note and drops the rest', () => {
    expect(noteDraftSchema.parse(draft)).toMatchObject({ page: 140, quote: 'A line', body: null })
    expect(noteDraftSchema.parse({ ...draft, about: 'chapter', body: 'Hm' })).toMatchObject({
      chapter: 8,
      page: null,
      quote: null,
    })
    expect(noteDraftSchema.parse({ ...draft, about: 'book', body: 'Hm' }).chapter).toBeNull()
  })

  it('needs words, and a chapter note needs its chapter', () => {
    expect(noteDraftSchema.safeParse({ ...draft, quote: ' ' }).success).toBe(false)
    expect(noteDraftSchema.safeParse({ ...draft, about: 'book' }).success).toBe(false)
    expect(
      noteDraftSchema.safeParse({ ...draft, about: 'chapter', chapter: null, body: 'Hm' }).success,
    ).toBe(false)
  })
})

describe('notes on a screen', () => {
  it('says where each belongs', () => {
    expect(noteWhere({ about: 'book', chapter: null, page: null })).toBe('Whole book')
    expect(noteWhere({ about: 'chapter', chapter: 7, page: null })).toBe('Chapter 7')
    expect(noteWhere({ about: 'line', chapter: 8, page: 140 })).toBe('Chapter 8, page 140')
    expect(noteWhere({ about: 'line', chapter: null, page: 38 })).toBe('Page 38')
    expect(noteWhere({ about: 'line', chapter: null, page: null })).toBe('A line')
  })

  it('goes through the book in order, the whole book first', () => {
    const notes = [
      note(1, { chapter: 8, page: 140 }),
      note(2, { chapter: 2 }),
      note(3, { about: 'book' }),
      note(4, { chapter: 8, page: 12 }),
    ]
    expect(inBookOrder(notes).map((each) => each.id)).toEqual([id(3), id(2), id(4), id(1)])
  })

  it('finds the quotes, newest first', () => {
    const notes = [note(1, { quote: 'old' }), note(2, {}), note(3, { quote: 'new' })]
    expect(quotesIn(notes).map((each) => each.quote)).toEqual(['new', 'old'])
  })
})
