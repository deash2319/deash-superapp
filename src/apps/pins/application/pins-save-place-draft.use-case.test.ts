import { describe, expect, it } from 'vitest'
import type { Link } from '../domain/pins-link.entity'
import type { Place, PlaceDraft } from '../domain/pins-place.entity'
import { buildPlace } from '../domain/pins.builders'
import {
  createMemoryPlaceRepository,
  createMemoryRowRepository,
} from './pins-row.memory-repository'
import { savePlaceDraft } from './pins-save-place-draft.use-case'
import type { PinsServices } from './pins.ports'

const DRAFT: PlaceDraft = {
  name: 'Slow Bakes',
  section: 'eat',
  kind: 'bakery',
  summary: 'Sourdough beside the river, at fair prices.',
  country: 'SG',
  city: 'Singapore',
  area: null,
  address: '30 Robertson Quay',
  postalCode: '238251',
  googlePlaceId: null,
  cuisines: ['Bakery'],
  price: { low: 10, high: 20, currency: 'SGD' },
  hours: { mon: [{ open: '08:00', close: '17:00' }] },
  vibes: [],
  warnings: [],
  keyPoints: [],
  unsure: [],
  link: { url: 'https://www.instagram.com/reel/abc/?igsh=1', postedBy: 'someone', postedOn: null },
}

const SPOTS: Record<string, { latitude: number; longitude: number }> = {
  '238251': { latitude: 1.2913, longitude: 103.841 },
  '768160': { latitude: 1.4264, longitude: 103.8384 },
}

const build = (seed: Place[] = [], services: Partial<PinsServices> = {}) => {
  const places = createMemoryPlaceRepository(seed)
  const links = createMemoryRowRepository<Link>()
  let ids = 0
  const save = savePlaceDraft({
    places,
    links,
    findAddress: async ({ words }) => {
      const spot = SPOTS[words]
      return { ok: true, value: spot ? [{ ...spot, address: words, postalCode: words }] : [] }
    },
    toSgd: async () => 1287,
    newId: () => `id-${(ids += 1)}`,
    now: () => new Date('2027-01-02T10:00:00Z'),
    personId: 'me',
    ...services,
  })
  return { save, places, links }
}

describe('savePlaceDraft', () => {
  it('saves a place to wait, with its area and price worked out', async () => {
    const { save, links } = build()
    const saved = await save(DRAFT)
    expect(saved).toMatchObject({
      ok: true,
      value: {
        outcome: 'waiting',
        place: {
          status: 'waiting',
          area: 'Robertson & Clarke Quay',
          priceSgdCents: 1500,
          unsure: [],
          hoursCheckedOn: '2027-01-02',
          addedBy: 'me',
        },
      },
    })
    expect(await links.list()).toMatchObject([{ externalId: 'abc', postedBy: 'someone' }])
  })

  it('does not add the same reel again', async () => {
    const { save, places, links } = build()
    await save(DRAFT)
    expect(await save(DRAFT)).toMatchObject({ value: { outcome: 'already-saved' } })
    expect(await places.list()).toHaveLength(1)
    expect(await links.list()).toHaveLength(1)
  })

  it('adds another reel to a place we have', async () => {
    const { save, places, links } = build()
    await save(DRAFT)
    const other = { ...DRAFT, link: { ...DRAFT.link, url: 'https://www.instagram.com/reel/def/' } }
    expect(await save(other)).toMatchObject({ value: { outcome: 'already-saved' } })
    expect(await places.list()).toHaveLength(1)
    expect(await links.list()).toHaveLength(2)
  })

  it('makes two places of two outlets in one reel', async () => {
    const { save, places, links } = build()
    await save(DRAFT)
    const yishun = { ...DRAFT, address: 'Yishun Street 11', postalCode: '768160' }
    expect(await save(yishun)).toMatchObject({
      value: { outcome: 'waiting', place: { area: 'Yishun & Sembawang' } },
    })
    expect(await places.list()).toHaveLength(2)
    expect((await links.list()).map((link) => link.externalId)).toEqual(['abc', 'abc'])
  })

  it('lets a rejected place wait again when it is sent again', async () => {
    const rejected = buildPlace({
      name: 'Slow Bakes',
      status: 'rejected',
      ...SPOTS['238251'],
      decidedBy: 'me',
    })
    const { save } = build([rejected])
    expect(await save(DRAFT)).toMatchObject({
      value: { outcome: 'sent-back', place: { status: 'waiting', decidedBy: null } },
    })
  })

  it('saves it all the same when the map and the rates are down, and says what is unsure', async () => {
    const { save } = build([], {
      findAddress: async () => ({ ok: false, error: 'failed' }),
      toSgd: async () => null,
    })
    const yen = { ...DRAFT, price: { low: 1200, high: 1800, currency: 'JPY' } }
    expect(await save(yen)).toMatchObject({
      ok: true,
      value: { place: { latitude: null, unsure: ['area', 'address', 'price'] } },
    })
  })

  it('names what is wrong with a draft, and saves nothing', async () => {
    const { save, places } = build()
    const wrong = await save({ ...DRAFT, kind: 'pub', extra: 1 })
    expect(wrong.ok).toBe(false)
    if (!wrong.ok) expect(wrong.error.problems.join('\n')).toMatch(/kind: /)
    expect(await save({ ...DRAFT, link: { ...DRAFT.link, url: 'aubette' } })).toMatchObject({
      error: { problems: ['link.url: must be an https address'] },
    })
    expect(await places.list()).toEqual([])
  })
})
