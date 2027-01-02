import { describe, expect, it } from 'vitest'
import {
  bookDraftSchema,
  fitPage,
  isSameBook,
  matchesSearch,
  onShelf,
  placeLabel,
  readTo,
  shareRead,
} from './nook-book.entity'
import { aBook } from './nook-samples'

const TODAY = '2027-01-02'

describe('bookDraftSchema', () => {
  const draft = {
    title: ' Tidewater ',
    author: ' ',
    pages: null,
    genre: null,
    format: 'kobo',
    tags: [],
  }

  it('tidies what was typed', () => {
    expect(bookDraftSchema.parse({ ...draft, tags: ['Cosy', 'cosy ', 'sad'] })).toEqual({
      title: 'Tidewater',
      author: null,
      pages: null,
      genre: null,
      format: 'kobo',
      tags: ['cosy', 'sad'],
    })
  })

  it.each([{ title: '  ' }, { pages: 0 }, { pages: 1.5 }, { format: 'audio' }])(
    'refuses %o',
    (wrong) => expect(bookDraftSchema.safeParse({ ...draft, ...wrong }).success).toBe(false),
  )
})

describe('where someone is', () => {
  it('keeps a page inside the book', () => {
    expect(fitPage({ pages: 300 }, 305)).toBe(300)
    expect(fitPage({ pages: 300 }, -3)).toBe(0)
    expect(fitPage({ pages: null }, 900)).toBe(900)
  })

  it('has no share without a length', () => {
    expect(shareRead({ page: 150, pages: 300 })).toBe(0.5)
    expect(shareRead({ page: 150, pages: null })).toBeNull()
  })

  it('says it in words', () => {
    expect(placeLabel({ chapter: 8, page: 142 })).toBe('Chapter 8, page 142')
    expect(placeLabel({ chapter: 0, page: 60 })).toBe('Page 60')
    expect(placeLabel({ chapter: 3, page: 0 })).toBe('Chapter 3')
    expect(placeLabel({ chapter: 0, page: 0 })).toBe('Not started')
  })
})

describe('onShelf', () => {
  it('starts a book on the day it is picked up', () => {
    expect(onShelf(aBook(), 'reading', TODAY)).toMatchObject({ shelf: 'reading', startedOn: TODAY })
  })

  it('carries on a stopped book from where it was left', () => {
    const stopped = aBook({ shelf: 'stopped', page: 60, chapter: 4, startedOn: '2026-12-01' })
    expect(onShelf(stopped, 'reading', TODAY)).toMatchObject({
      page: 60,
      chapter: 4,
      startedOn: '2026-12-01',
    })
  })

  it('starts a finished book again from the beginning', () => {
    const finished = aBook({
      shelf: 'finished',
      page: 300,
      chapter: 20,
      startedOn: '2026-11-01',
      finishedOn: '2026-12-01',
    })
    expect(onShelf(finished, 'reading', TODAY)).toMatchObject({
      page: 0,
      chapter: 0,
      startedOn: TODAY,
      finishedOn: null,
    })
  })

  it('remembers when a stopped book was begun', () => {
    const reading = aBook({ shelf: 'reading', startedOn: '2026-12-01' })
    expect(onShelf(reading, 'stopped', TODAY).startedOn).toBe('2026-12-01')
    expect(onShelf(reading, 'want', TODAY).startedOn).toBeNull()
  })
})

describe('readTo', () => {
  it('moves the page and chapter apart, and starts a book not being read', () => {
    expect(readTo(aBook(), { page: 10, chapter: 1, today: TODAY })).toMatchObject({
      shelf: 'reading',
      page: 10,
      chapter: 1,
      startedOn: TODAY,
    })
  })
})

describe('isSameBook', () => {
  it('ignores case, accents and punctuation', () => {
    expect(
      isSameBook(
        { title: 'Café—Nights!', author: 'José Lima' },
        { title: 'cafe nights', author: 'Jose Lima' },
      ),
    ).toBe(true)
    expect(isSameBook({ title: 'A', author: null }, { title: 'A', author: 'B' })).toBe(false)
  })
})

describe('matchesSearch', () => {
  const book = aBook({ genre: 'Mystery', tags: ['cosy'] })
  it('finds every word, in any of its details', () => {
    expect(matchesSearch(book, 'lane tide')).toBe(true)
    expect(matchesSearch(book, 'cosy mystery')).toBe(true)
    expect(matchesSearch(book, 'tide horror')).toBe(false)
    expect(matchesSearch(book, '  ')).toBe(true)
  })
})
