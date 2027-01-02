import { expect, it } from 'vitest'
import { editOf, placeEditSchema } from '../domain/pins-place.entity'
import { createPinsMocks, MOCK_OTHER_ID, MOCK_PERSON_ID } from './pins.mocks'

const mocks = createPinsMocks(new Date('2027-06-15T04:00:00Z'))

it('has something for every screen', () => {
  const { places } = mocks
  expect(places.some(({ section }) => section === 'see')).toBe(true)
  expect(places.some(({ country }) => country !== 'SG')).toBe(true)
  expect(places.filter(({ status }) => status === 'waiting')).toHaveLength(2)
  expect(new Set(mocks.ratings.map(({ ownerId }) => ownerId))).toEqual(
    new Set([MOCK_PERSON_ID, MOCK_OTHER_ID]),
  )
})

it('holds only places the app would accept, and points only at what is there', () => {
  for (const place of mocks.places) {
    expect(placeEditSchema.safeParse(editOf(place)).error?.issues).toBeUndefined()
  }
  const places = new Set(mocks.places.map(({ id }) => id))
  const visits = new Set(mocks.visits.map(({ id }) => id))
  for (const row of [...mocks.links, ...mocks.stills, ...mocks.visits, ...mocks.wants]) {
    expect(places.has(row.placeId)).toBe(true)
  }
  for (const row of [...mocks.ratings, ...mocks.visitPhotos]) {
    expect(visits.has(row.visitId)).toBe(true)
  }
})
