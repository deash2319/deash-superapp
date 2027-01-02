import { expect, it } from 'vitest'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import {
  createMockPinsContainer,
  createSupabasePinsContainer,
  MOCK_PERSON_ID,
  NO_SERVICES,
} from './pins.container'

const now = new Date('2027-06-15T04:00:00Z')

it('runs every use case on the same places', async () => {
  const app = createMockPinsContainer('empty', now)
  const saved = await app.savePlaceDraft({
    name: 'New',
    section: 'eat',
    kind: 'cafe',
    summary: 'A cafe.',
    country: 'SG',
    city: 'Singapore',
    area: 'Orchard',
    address: null,
    postalCode: null,
    googlePlaceId: null,
    cuisines: [],
    price: null,
    hours: null,
    vibes: [],
    warnings: [],
    keyPoints: [],
    unsure: [],
    link: { url: 'https://www.instagram.com/reel/a/', postedBy: null, postedOn: null },
  })
  if (!saved.ok) throw new Error(saved.error.problems.join())
  const { id, version } = saved.value.place
  const photo = { mimeType: 'image/jpeg' as const, base64: `/9j/${'A'.repeat(396)}` }
  const still = await app.addStill({ placeId: id, position: 1, photo })
  if (!still.ok) throw new Error(still.error)
  expect(await app.getStills(id)).toHaveLength(1)
  await app.decidePlaces({ status: 'approved', places: [{ id, version }] })
  await app.chooseCover({ placeId: id, stillId: still.value.id })
  await app.saveSettings({ country: 'KR' })
  expect(await app.getOverview()).toMatchObject({
    personId: MOCK_PERSON_ID,
    places: [{ name: 'New', status: 'approved', area: 'Orchard', coverStillId: still.value.id }],
    settings: { country: 'KR' },
  })
})

it('starts with sample places when asked', async () => {
  const { places, stills } = await createMockPinsContainer('sample', now).getOverview()
  expect(places.length).toBeGreaterThan(5)
  expect(stills[0]?.src).toMatch(/^data:/)
})

it('reads every table of the signed-in household', async () => {
  const fake = createSupabaseFake()
  const context = { client: fake.client, householdId: 'h1', userId: 'u1' }
  const overview = await createSupabasePinsContainer(context, NO_SERVICES).getOverview()
  expect(overview.places).toEqual([])
  expect(new Set(fake.queries.map(({ table }) => table))).toEqual(
    new Set([
      'places',
      'links',
      'stills',
      'plans',
      'visits',
      'visit_photos',
      'ratings',
      'wants',
      'person_settings',
    ]),
  )
})
