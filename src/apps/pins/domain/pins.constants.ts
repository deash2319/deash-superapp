/** Where a place is between Claude finding it and us seeing it in Eat or See. */
export const STATUSES = ['waiting', 'approved', 'rejected'] as const
export type Status = (typeof STATUSES)[number]

export const SECTIONS = ['eat', 'see'] as const
export type Section = (typeof SECTIONS)[number]
export const SECTION_LABELS: Record<Section, string> = { eat: 'Eat', see: 'See' }

/** What a place is. The kinds of See are its tabs; the kinds of Eat only describe. */
export const KINDS = {
  eat: ['cafe', 'restaurant', 'bar', 'hawker', 'bakery', 'dessert'],
  see: ['nature', 'museum', 'shop', 'activity'],
} as const satisfies Record<Section, readonly string[]>
export type Kind = (typeof KINDS)[Section][number]
export const ALL_KINDS: readonly Kind[] = [...KINDS.eat, ...KINDS.see]
export const KIND_LABELS: Record<Kind, string> = {
  cafe: 'Cafe',
  restaurant: 'Restaurant',
  bar: 'Bar',
  hawker: 'Hawker',
  bakery: 'Bakery',
  dessert: 'Dessert',
  nature: 'Nature',
  museum: 'Museum',
  shop: 'Shop',
  activity: 'Activity',
}

export const PLATFORMS = ['instagram', 'tiktok', 'youtube', 'other'] as const
export type Platform = (typeof PLATFORMS)[number]

/** What one person pays, in SGD wherever the place is. */
export const PRICE_BANDS = ['under-20', '20-40', 'over-40'] as const
export type PriceBand = (typeof PRICE_BANDS)[number]
export const PRICE_BAND_LABELS: Record<PriceBand, string> = {
  'under-20': '<$20',
  '20-40': '$20–40',
  'over-40': '>$40',
}

export const CLOSURES = ['open', 'maybe-closed', 'closed'] as const
export type Closure = (typeof CLOSURES)[number]

/** Monday first, as the hours are kept. */
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
}

/** Fields Claude may mark as a guess; New shows them in orange. */
export const UNSURE_FIELDS = [
  'name',
  'kind',
  'city',
  'area',
  'address',
  'price',
  'hours',
  'cuisines',
] as const
export type UnsureField = (typeof UNSURE_FIELDS)[number]
export const UNSURE_LABELS: Record<UnsureField, string> = {
  name: 'name',
  kind: 'type',
  city: 'city',
  area: 'area',
  address: 'address',
  price: 'price',
  hours: 'hours',
  cuisines: 'cuisine',
}

/** Stills Claude may take of one place, and photos we may add to one visit. */
export const MAX_STILLS = 5
export const MAX_VISIT_PHOTOS = 6

export type PinsError =
  'invalid-input' | 'not-found' | 'changed-meanwhile' | 'signed-out' | 'no-household' | 'failed'
