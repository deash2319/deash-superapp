import type { CalendarEvent } from '../domain/calendar-event.entity'

/**
 * Where the household's events are kept. Deletes only mark a row deleted (ADR-0003), so
 * `restore` can bring it back for Undo; every read skips deleted rows.
 */
export type EventRepository = {
  /** Every live event, repeats stored once. */
  listLive: () => Promise<CalendarEvent[]>
  /** A live event, or null when it is missing or deleted. */
  findById: (id: string) => Promise<CalendarEvent | null>
  add: (event: CalendarEvent) => Promise<void>
  /** Saves the editable fields of an existing event. */
  update: (event: CalendarEvent) => Promise<void>
  softDelete: (ids: readonly string[]) => Promise<void>
  restore: (ids: readonly string[]) => Promise<void>
}
