import { z } from 'zod'
import { hoursSchema, type Hours } from './pins-hours.entity'
import {
  ALL_KINDS,
  KINDS,
  SECTIONS,
  UNSURE_FIELDS,
  type Closure,
  type Kind,
  type Section,
  type Status,
  type UnsureField,
} from './pins.constants'

export type Place = {
  id: string
  status: Status
  section: Section
  kind: Kind
  name: string
  /** One line in our words. */
  summary: string
  /** Two-letter code. */
  country: string
  city: string
  area: string | null
  address: string | null
  postalCode: string | null
  latitude: number | null
  longitude: number | null
  googlePlaceId: string | null
  cuisines: string[]
  /** What one person pays, in the place's currency. */
  priceLowCents: number | null
  priceHighCents: number | null
  currency: string
  /** The middle of that range in SGD, which decides its price tab. */
  priceSgdCents: number | null
  hours: Hours | null
  hoursCheckedOn: string | null
  vibes: string[]
  warnings: string[]
  keyPoints: string[]
  /** What Claude guessed. */
  unsure: UnsureField[]
  closure: Closure
  closureCheckedOn: string | null
  coverStillId: string | null
  decidedBy: string | null
  decidedAt: string | null
  addedBy: string | null
  addedAt: string
  /** Changes with every save, so an edit never writes over one it has not seen. */
  version: string
}

export const dateKeySchema = z.iso.date()

const text = (max: number) => z.string().trim().min(1).max(max)
const words = (most: number, max: number) =>
  z
    .array(text(max))
    .max(most)
    .transform((list) => [...new Set(list)])

/** What one person pays, in whole money and not cents: that is how menus and Claude say it. */
const priceSchema = z
  .strictObject({
    low: z.number().min(0).max(100_000_000),
    high: z.number().min(0).max(100_000_000),
    currency: z.string().regex(/^[A-Z]{3}$/),
  })
  .refine(({ low, high }) => high >= low, { error: 'high must not be below low', path: ['high'] })

const fields = {
  name: text(120).describe('As on its map listing'),
  section: z.enum(SECTIONS),
  kind: z.enum(ALL_KINDS as [Kind, ...Kind[]]),
  summary: text(200).describe('One plain sentence on why to go, in your own words'),
  country: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .describe('Two capital letters, such as SG or KR'),
  city: text(80),
  area: text(80)
    .nullable()
    .describe('Neighbourhood abroad. Null in Singapore, where it is worked out from the address'),
  address: text(300).nullable().describe('Street address with the unit number'),
  postalCode: text(12).nullable().describe('Singapore: always look it up, it places the pin'),
  cuisines: words(6, 40).describe('Such as Coffee, Brunch, Japanese. Empty for sights'),
  price: priceSchema
    .nullable()
    .describe('A usual order for one person, in the place’s own currency. Free is 0 to 0'),
  hours: hoursSchema
    .nullable()
    .describe('24-hour times by day. An empty day is closed; leave out a day you do not know'),
  vibes: words(8, 40).describe('Such as date night, quiet, good for groups, pet-friendly'),
  warnings: words(8, 200).describe('Such as long queues, cash only, closes early'),
  keyPoints: words(12, 200).describe('What the post says is worth knowing, in your own words'),
  unsure: z
    .array(z.enum(UNSURE_FIELDS))
    .max(UNSURE_FIELDS.length)
    .describe('Every field you guessed'),
}

const kindFits = ({ section, kind }: { section: Section; kind: Kind }) =>
  (KINDS[section] as readonly Kind[]).includes(kind)
const KIND_ERROR = { error: 'this kind is not one of that section', path: ['kind'] }

/**
 * The one format Claude fills in for a place. Anything missing, misspelt or extra is refused, with
 * the field named, so a place never arrives half right without saying so.
 */
export const placeDraftSchema = z
  .strictObject({
    ...fields,
    googlePlaceId: text(300).nullable().describe('From the map lookup, copied exactly'),
    link: z.strictObject({
      url: z.string().max(500),
      postedBy: text(100).nullable(),
      postedOn: dateKeySchema.nullable(),
    }),
  })
  .refine(kindFits, KIND_ERROR)
export type PlaceDraft = z.input<typeof placeDraftSchema>

/** What a person can change, in New or on the place's page. */
export const placeEditSchema = z.strictObject(fields).refine(kindFits, KIND_ERROR)
export type PlaceEdit = z.input<typeof placeEditSchema>
export type PlaceFields = z.output<typeof placeEditSchema>

/** A place as its form starts from it. */
export const editOf = (place: Place): PlaceEdit => ({
  name: place.name,
  section: place.section,
  kind: place.kind,
  summary: place.summary,
  country: place.country,
  city: place.city,
  area: place.area,
  address: place.address,
  postalCode: place.postalCode,
  cuisines: place.cuisines,
  price:
    place.priceLowCents === null || place.priceHighCents === null
      ? null
      : {
          low: place.priceLowCents / 100,
          high: place.priceHighCents / 100,
          currency: place.currency,
        },
  hours: place.hours,
  vibes: place.vibes,
  warnings: place.warnings,
  keyPoints: place.keyPoints,
  unsure: place.unsure,
})
