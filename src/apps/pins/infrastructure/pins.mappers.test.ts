import { expect, it } from 'vitest'
import {
  LINK_ROWS,
  PLACE_ROWS,
  PLAN_ROWS,
  RATING_ROWS,
  SETTINGS_ROWS,
  STILL_ROWS,
  VISIT_PHOTO_ROWS,
  VISIT_ROWS,
  WANT_ROWS,
  type RowMapper,
} from './pins.mappers'
import { createPinsMocks } from './pins.mocks'

const mocks = createPinsMocks(new Date('2027-06-15T04:00:00Z'))
/** What the database would fill in by itself. */
const filledIn = (row: object) => {
  const { addedBy, addedAt, version } = row as Record<string, unknown>
  return { created_by: addedBy, created_at: addedAt, updated_at: version }
}

const roundTrip = <T extends object>(mapper: RowMapper<T>, rows: readonly T[]) => {
  expect(rows.length).toBeGreaterThan(0)
  for (const row of rows) {
    const saved = mapper.fromRow(row)
    expect(Object.values(saved).every((value) => value !== undefined)).toBe(true)
    expect(mapper.toRow({ ...filledIn(row), ...saved })).toEqual(row)
  }
}

it('reads back every row as it was written', () => {
  roundTrip(PLACE_ROWS, mocks.places)
  roundTrip(LINK_ROWS, mocks.links)
  roundTrip(STILL_ROWS, mocks.stills)
  roundTrip(PLAN_ROWS, mocks.plans)
  roundTrip(VISIT_ROWS, mocks.visits)
  roundTrip(VISIT_PHOTO_ROWS, mocks.visitPhotos)
  roundTrip(RATING_ROWS, mocks.ratings)
  roundTrip(WANT_ROWS, mocks.wants)
  roundTrip(SETTINGS_ROWS, mocks.settings)
})

it('never writes who added a row, or when it changed', () => {
  const written = Object.keys(PLACE_ROWS.fromRow(mocks.places[0]!))
  expect(written).not.toContain('created_by')
  expect(written).not.toContain('updated_at')
})

it('refuses a row that is not what it should be', () => {
  expect(() => PLACE_ROWS.toRow({ id: 'a' })).toThrow()
})
