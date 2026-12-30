import type { CalendarEvent } from '../domain/calendar-event.entity'

/** An event with a mark of which save it is from; any later save gives it another one. */
export type StoredEvent = CalendarEvent & { version: string }

/**
 * Where the household's events are kept. Deletes only mark a row deleted (ADR-0003), so
 * `restore` can bring it back for Undo; every read skips deleted rows.
 */
export type EventRepository = {
  /** Every live event, repeats stored once. */
  listLive: () => Promise<CalendarEvent[]>
  /** A live event, or null when it is missing or deleted. */
  findById: (id: string) => Promise<StoredEvent | null>
  add: (event: CalendarEvent) => Promise<void>
  /**
   * Saves the editable fields of an event, only if it is still the version that was read.
   * @returns false when nothing was saved, because it was changed or deleted since
   */
  update: (event: StoredEvent) => Promise<boolean>
  softDelete: (ids: readonly string[]) => Promise<void>
  restore: (ids: readonly string[]) => Promise<void>
}
