import { expect, it } from 'vitest'
import {
  BOOK_ROWS,
  GOAL_ROWS,
  LIST_BOOK_ROWS,
  LIST_ROWS,
  NOTE_ROWS,
  REVIEW_ROWS,
  type RowMapper,
} from './nook.mappers'
import { createNookMocks } from './nook.mocks'

const mocks = createNookMocks(new Date('2027-01-20T04:00:00Z'))

const roundTrip = <T>(mapper: RowMapper<T>, rows: readonly T[]) => {
  expect(rows.length).toBeGreaterThan(0)
  for (const row of rows) {
    const saved = mapper.fromRow(row)
    expect(mapper.toRow(saved)).toEqual(row)
    // Every column written is one that is read back.
    expect(mapper.columns.split(', ').sort()).toEqual(Object.keys(saved).sort())
  }
}

it('reads back every row as it was written', () => {
  roundTrip(BOOK_ROWS, mocks.books)
  roundTrip(REVIEW_ROWS, mocks.reviews)
  roundTrip(NOTE_ROWS, mocks.notes)
  roundTrip(LIST_ROWS, mocks.lists)
  roundTrip(LIST_BOOK_ROWS, mocks.listBooks)
  roundTrip(GOAL_ROWS, mocks.goals)
})

it('shows a list whose colour the app no longer has', () => {
  expect(LIST_ROWS.toRow({ id: 'a', owner_id: 'b', name: 'L', colour: 'gone' }).colour).toBe('leaf')
})

it('refuses a row that is not what it should be', () => {
  expect(() => BOOK_ROWS.toRow({ id: 'a' })).toThrow()
})
