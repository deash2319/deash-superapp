import type { PinsSeed } from '../application/pins-repositories.memory-repository'
import type { Place } from '../domain/pins-place.entity'
import { defaultSettings } from '../domain/pins-settings.entity'
import { buildPlace } from '../domain/pins.builders'

export const MOCK_PERSON_ID = '00000000-0000-4000-9000-000000000001'
export const MOCK_OTHER_ID = '00000000-0000-4000-9000-000000000002'
export const MOCK_OTHER_NAME = 'Sam'

const DAY_MS = 24 * 60 * 60 * 1000
const uuid = (group: number, n: number) =>
  `00000000-0000-4000-8${String(group).padStart(3, '0')}-${String(n).padStart(12, '0')}`

const daily = (open: string, close: string) => {
  const day = [{ open, close }]
  return { mon: day, tue: day, wed: day, thu: day, fri: day, sat: day, sun: day }
}

/** Made-up places: none of these exists. */
const PLACES: readonly Partial<Place>[] = [
  {
    name: 'Tidewater',
    summary: 'Coffee and small cakes by the river.',
    hours: { ...daily('08:00', '17:00'), tue: [] },
    vibes: ['quiet', 'good for reading'],
    keyPoints: ['Order the sea salt latte', 'Seats by the window go first'],
  },
  {
    name: 'Morrow',
    kind: 'bakery',
    summary: 'Sourdough with things on it, at fair prices.',
    area: 'Katong & Joo Chiat',
    address: '9 Made-up Road',
    postalCode: '428900',
    latitude: 1.309,
    longitude: 103.902,
    cuisines: ['Bakery', 'Brunch'],
    priceLowCents: 2000,
    priceHighCents: 3000,
    priceSgdCents: 2500,
    hours: daily('09:00', '16:00'),
    warnings: ['Queue at weekends'],
  },
  {
    name: 'Kettle & Pine',
    kind: 'restaurant',
    summary: 'Wood fire, six tables and a short menu.',
    area: 'Tanjong Pagar & Telok Ayer',
    address: '4 Nowhere Street',
    postalCode: '068900',
    latitude: 1.279,
    longitude: 103.845,
    cuisines: ['European'],
    priceLowCents: 7000,
    priceHighCents: 11000,
    priceSgdCents: 9000,
    hours: { ...daily('18:00', '00:00'), mon: [] },
    vibes: ['date night'],
    warnings: ['Book a week ahead'],
  },
  {
    name: 'Lantern Bar',
    kind: 'bar',
    summary: 'Highballs up a narrow stair.',
    area: 'Kampong Glam',
    address: '22 Imagined Lane',
    postalCode: '199400',
    latitude: 1.302,
    longitude: 103.8592,
    cuisines: ['Japanese'],
    priceLowCents: 2500,
    priceHighCents: 4000,
    priceSgdCents: 3250,
    hours: { fri: [{ open: '18:00', close: '02:00' }], sat: [{ open: '18:00', close: '02:00' }] },
    vibes: ['date night', 'late'],
  },
  {
    name: 'Fernway Trail',
    section: 'see',
    kind: 'nature',
    summary: 'An hour of shade with a view at the end.',
    area: 'Thomson & Bishan',
    address: null,
    postalCode: null,
    latitude: 1.352,
    longitude: 103.839,
    cuisines: [],
    priceLowCents: 0,
    priceHighCents: 0,
    priceSgdCents: 0,
    warnings: ['Bring water'],
  },
  {
    name: 'The Paper House',
    section: 'see',
    kind: 'museum',
    summary: 'Three small rooms about printing.',
    area: 'City Hall & Marina Bay',
    latitude: 1.2895,
    longitude: 103.856,
    cuisines: [],
  },
  {
    name: 'Snow Peach',
    country: 'KR',
    city: 'Seoul',
    area: 'Seongsu',
    summary: 'Peach bingsu in an old shoe factory.',
    kind: 'dessert',
    address: '1 Example-gil',
    postalCode: '04780',
    latitude: 37.5446,
    longitude: 127.0557,
    cuisines: ['Dessert'],
    priceLowCents: 1_200_000,
    priceHighCents: 1_800_000,
    currency: 'KRW',
    priceSgdCents: 1480,
  },
  {
    name: 'Halcyon',
    status: 'waiting',
    summary: 'Brunch in a garden, with a kids’ menu.',
    area: 'Kallang',
    latitude: 1.307,
    longitude: 103.869,
    cuisines: ['Brunch'],
    priceLowCents: 2000,
    priceHighCents: 4000,
    priceSgdCents: 3000,
    unsure: ['price'],
    keyPoints: ['Bakes from $2.50'],
  },
  {
    name: 'Ninefold',
    status: 'waiting',
    summary: 'Matcha, whisked at the counter.',
    area: 'Jalan Besar & Lavender',
    latitude: 1.311,
    longitude: 103.86,
    cuisines: ['Coffee', 'Matcha'],
    unsure: ['address', 'hours'],
  },
]

/** A made-up set of places with a few visits, for local work and the tests (ADR-0007). */
export const createPinsMocks = (now: Date): PinsSeed => {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString()
  const places = PLACES.map((change, index) => {
    const isWaiting = change.status === 'waiting'
    return buildPlace({
      id: uuid(1, index + 1),
      coverStillId: uuid(2, index * 10 + 1),
      decidedBy: isWaiting ? null : MOCK_PERSON_ID,
      decidedAt: isWaiting ? null : ago(40 - index),
      addedBy: index % 2 ? MOCK_OTHER_ID : MOCK_PERSON_ID,
      addedAt: ago(50 - index),
      ...change,
    })
  })
  const at = (index: number) => places[index]?.id ?? ''
  const visitOf = (n: number, place: number, days: number, spentCents: number, line: string) => ({
    id: uuid(3, n),
    placeId: at(place),
    visitedOn: ago(days).slice(0, 10),
    spentCents,
    line,
    reorder: n === 1 ? 'The plum toast' : null,
    avoid: n === 2 ? 'The iced tea' : null,
    planId: null,
    addedBy: MOCK_PERSON_ID,
    addedAt: ago(days),
  })
  const rating = (n: number, visit: number, ownerId: string, halfStars: number) => ({
    id: uuid(4, n),
    ownerId,
    visitId: uuid(3, visit),
    halfStars,
  })
  return {
    places,
    links: places.map((place, index) => ({
      id: uuid(5, index + 1),
      placeId: place.id,
      url: `https://www.instagram.com/reel/sample${index}/`,
      platform: 'instagram',
      externalId: `sample${index}`,
      postedBy: 'someone.eats',
      postedOn: ago(60).slice(0, 10),
    })),
    stills: places.flatMap((place, index) =>
      [1, 2, 3].map((position) => ({
        id: uuid(2, index * 10 + position),
        placeId: place.id,
        path: `2027/sample-${index}-${position}.jpg`,
        position,
      })),
    ),
    plans: [
      {
        id: uuid(6, 1),
        placeId: at(2),
        eventId: uuid(7, 1),
        startsAt: new Date(now.getTime() + 5 * DAY_MS).toISOString(),
        kind: 'date',
      },
    ],
    visits: [
      visitOf(1, 1, 3, 4200, 'Warm bread, and a seat in the sun.'),
      visitOf(2, 0, 12, 2150, 'The latte is worth the walk.'),
      visitOf(3, 3, 30, 8800, 'Stayed for one more.'),
      visitOf(4, 1, 45, 3900, 'First time. We will be back.'),
    ],
    visitPhotos: [1, 2, 3, 4].map((n) => ({
      id: uuid(8, n),
      visitId: uuid(3, n),
      path: `2027/sample-visit-${n}.jpg`,
      position: 1,
    })),
    ratings: [
      rating(1, 1, MOCK_PERSON_ID, 9),
      rating(2, 1, MOCK_OTHER_ID, 8),
      rating(3, 2, MOCK_PERSON_ID, 8),
      rating(4, 2, MOCK_OTHER_ID, 5),
      rating(5, 3, MOCK_OTHER_ID, 7),
      rating(6, 4, MOCK_PERSON_ID, 8),
      rating(7, 4, MOCK_OTHER_ID, 8),
    ],
    wants: [
      { id: uuid(9, 1), ownerId: MOCK_PERSON_ID, placeId: at(2) },
      { id: uuid(9, 2), ownerId: MOCK_OTHER_ID, placeId: at(2) },
      { id: uuid(9, 3), ownerId: MOCK_OTHER_ID, placeId: at(4) },
    ],
    settings: [defaultSettings(uuid(10, 1), MOCK_PERSON_ID)],
  }
}
