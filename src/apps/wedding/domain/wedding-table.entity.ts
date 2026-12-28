import { z } from 'zod'
import { MAX_TABLE_SEATS, TABLE_NAME_MAX_LENGTH } from './wedding.constants'
import type { Guest } from './wedding-invite.entity'

/** A dinner table. */
export type Table = {
  id: string
  name: string
  seats: number
  /** Order on the Seating screen. */
  position: number
}

/** What the Edit table sheet sends. */
export const tableDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name the table.')
    .max(TABLE_NAME_MAX_LENGTH, `Keep it under ${TABLE_NAME_MAX_LENGTH} letters.`),
  seats: z
    .number()
    .int()
    .min(1, 'A table needs at least one seat.')
    .max(MAX_TABLE_SEATS, `Up to ${MAX_TABLE_SEATS} seats.`),
})
export type TableDraft = z.input<typeof tableDraftSchema>

/** The guests at a table, in the order they were seated. */
export const guestsAt = (tableId: string, guests: readonly Guest[]) =>
  guests
    .filter((guest) => guest.tableId === tableId)
    .sort((a, b) => (a.seatedAt?.getTime() ?? 0) - (b.seatedAt?.getTime() ?? 0))

/**
 * Who loses their seat when a table goes down to `seats`: the most recently seated, so the
 * people placed first keep their places.
 */
export const guestsToUnseat = (tableId: string, seats: number, guests: readonly Guest[]) =>
  guestsAt(tableId, guests).slice(seats)

/** "5 of 6 seats". */
export const seatsLabel = (seated: number, seats: number) => `${seated} of ${seats} seats`

/** "5 seated · 1 seat free", for the Edit table sheet. */
export const seatsFreeLabel = (seated: number, seats: number) => {
  const free = Math.max(0, seats - seated)
  return `${seated} seated · ${free} ${free === 1 ? 'seat' : 'seats'} free`
}

/** A name for a new table: "Table 5" when there are four. */
export const nextTableName = (tables: readonly Table[]) => `Table ${tables.length + 1}`
