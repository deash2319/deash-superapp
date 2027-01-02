/**
 * Mappers turn a database row (snake_case) into the shapes the app uses, and back. Rows are
 * checked with zod on the way in, so a changed column shows up as a clear error.
 */
import { z } from 'zod'
import { hoursSchema } from '../domain/pins-hours.entity'
import type { Link } from '../domain/pins-link.entity'
import type { Place } from '../domain/pins-place.entity'
import type { PersonSettings } from '../domain/pins-settings.entity'
import type { Still } from '../domain/pins-still.entity'
import type { Plan, Rating, Visit, VisitPhoto, Want } from '../domain/pins-visit.entity'
import {
  ALL_KINDS,
  CLOSURES,
  PLATFORMS,
  SECTIONS,
  STATUSES,
  UNSURE_FIELDS,
  type Kind,
} from '../domain/pins.constants'

/** How one kind of row is read from and written to its table. The repository adds the household. */
export type RowMapper<T> = {
  table: string
  columns: string
  toRow: (row: unknown) => T
  fromRow: (row: T) => Record<string, unknown>
}

/** Columns the database fills in itself, under the names the app gives them. Never written. */
const FILLED_IN: Record<string, string> = {
  created_by: 'addedBy',
  created_at: 'addedAt',
  updated_at: 'version',
}

const camel = (column: string) =>
  FILLED_IN[column] ?? column.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())

/**
 * Every column is its property in snake_case, so the names are turned mechanically; the round trip
 * in the tests proves each one.
 */
const mapperOf = <T>(table: string, schema: z.ZodObject): RowMapper<T> => {
  const columns = Object.keys(schema.shape)
  return {
    table,
    columns: columns.join(', '),
    toRow: (raw) => {
      const row = schema.parse(raw)
      return Object.fromEntries(columns.map((column) => [camel(column), row[column]])) as T
    },
    fromRow: (row) =>
      Object.fromEntries(
        columns
          .filter((column) => !(column in FILLED_IN))
          .map((column) => [column, (row as Record<string, unknown>)[camel(column)]]),
      ),
  }
}

const id = z.string()
const words = z.string().nullable()
const number = z.number().nullable()

export const PLACE_ROWS = mapperOf<Place>(
  'places',
  z.object({
    id,
    status: z.enum(STATUSES),
    section: z.enum(SECTIONS),
    kind: z.enum(ALL_KINDS as [Kind, ...Kind[]]),
    name: z.string(),
    summary: z.string(),
    country: z.string(),
    city: z.string(),
    area: words,
    address: words,
    postal_code: words,
    latitude: number,
    longitude: number,
    google_place_id: words,
    cuisines: z.array(z.string()),
    price_low_cents: number,
    price_high_cents: number,
    currency: z.string(),
    price_sgd_cents: number,
    hours: hoursSchema.nullable(),
    hours_checked_on: words,
    vibes: z.array(z.string()),
    warnings: z.array(z.string()),
    key_points: z.array(z.string()),
    unsure: z.array(z.enum(UNSURE_FIELDS)),
    closure: z.enum(CLOSURES),
    closure_checked_on: words,
    cover_still_id: words,
    decided_by: words,
    decided_at: words,
    created_by: words,
    created_at: z.string(),
    updated_at: z.string(),
  }),
)

export const LINK_ROWS = mapperOf<Link>(
  'links',
  z.object({
    id,
    place_id: id,
    url: z.string(),
    platform: z.enum(PLATFORMS),
    external_id: z.string(),
    posted_by: words,
    posted_on: words,
  }),
)

export const STILL_ROWS = mapperOf<Still>(
  'stills',
  z.object({ id, place_id: id, path: z.string(), position: z.number() }),
)

export const PLAN_ROWS = mapperOf<Plan>(
  'plans',
  z.object({
    id,
    place_id: id,
    event_id: id,
    starts_at: z.string(),
    kind: z.enum(['date', 'visit']),
  }),
)

export const VISIT_ROWS = mapperOf<Visit>(
  'visits',
  z.object({
    id,
    place_id: id,
    visited_on: z.string(),
    spent_cents: number,
    line: words,
    reorder: words,
    avoid: words,
    plan_id: words,
    created_by: words,
    created_at: z.string(),
  }),
)

export const VISIT_PHOTO_ROWS = mapperOf<VisitPhoto>(
  'visit_photos',
  z.object({ id, visit_id: id, path: z.string(), position: z.number() }),
)

export const RATING_ROWS = mapperOf<Rating>(
  'ratings',
  z.object({ id, owner_id: id, visit_id: id, half_stars: z.number() }),
)

export const WANT_ROWS = mapperOf<Want>('wants', z.object({ id, owner_id: id, place_id: id }))

export const SETTINGS_ROWS = mapperOf<PersonSettings>(
  'person_settings',
  z.object({
    id,
    owner_id: id,
    country: z.string(),
    is_after_visit_on: z.boolean(),
    is_date_night_on: z.boolean(),
    is_closed_check_on: z.boolean(),
  }),
)
