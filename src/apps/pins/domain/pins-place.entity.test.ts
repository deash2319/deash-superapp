import { describe, expect, it } from 'vitest'
import { editOf, placeDraftSchema, placeEditSchema, type PlaceDraft } from './pins-place.entity'
import { buildPlace } from './pins.builders'

const DRAFT: PlaceDraft = {
  name: ' Aubette ',
  section: 'eat',
  kind: 'cafe',
  summary: 'Countryside brunch and house-made bakes.',
  country: 'SG',
  city: 'Singapore',
  area: null,
  address: '66 Kampong Bugis #01-01',
  postalCode: '338987',
  googlePlaceId: null,
  cuisines: ['Brunch', 'Brunch'],
  price: { low: 20, high: 30, currency: 'SGD' },
  hours: null,
  vibes: [],
  warnings: [],
  keyPoints: [],
  unsure: ['price'],
  link: { url: 'https://www.instagram.com/reel/a/', postedBy: 'bakeneatdiary', postedOn: null },
}
const errorsOf = (draft: unknown) =>
  placeDraftSchema.safeParse(draft).error?.issues.map((issue) => issue.path.join('.')) ?? []

describe('placeDraftSchema', () => {
  it('takes a whole draft, tidied', () => {
    expect(placeDraftSchema.parse(DRAFT)).toMatchObject({ name: 'Aubette', cuisines: ['Brunch'] })
  })

  it('names the field that is missing, wrong or in the wrong section', () => {
    const { summary, ...rest } = DRAFT
    expect(summary).toBeTruthy()
    expect(errorsOf(rest)).toEqual(['summary'])
    expect(errorsOf({ ...DRAFT, country: 'Singapore' })).toEqual(['country'])
    expect(errorsOf({ ...DRAFT, kind: 'museum' })).toEqual(['kind'])
    expect(errorsOf({ ...DRAFT, price: { low: 9, high: 5, currency: 'SGD' } })).toEqual([
      'price.high',
    ])
  })

  it('refuses a field it does not know instead of dropping it', () => {
    expect(placeDraftSchema.safeParse({ ...DRAFT, rating: 5 }).success).toBe(false)
  })
})

it('gives a form what the place has, and takes it back unchanged', () => {
  const place = buildPlace({ priceLowCents: 950, priceHighCents: 2000 })
  expect(editOf(place).price).toEqual({ low: 9.5, high: 20, currency: 'SGD' })
  expect(placeEditSchema.parse(editOf(place))).toEqual(editOf(place))
  expect(editOf(buildPlace({ priceLowCents: null, priceHighCents: null })).price).toBeNull()
})
