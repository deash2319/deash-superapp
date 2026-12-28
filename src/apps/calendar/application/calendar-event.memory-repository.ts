import type { CalendarEvent } from '../domain/calendar-event.entity'
import type { EventRepository } from './calendar-event.repository'

type Row = { event: CalendarEvent; isDeleted: boolean }

const byStart = (a: CalendarEvent, b: CalendarEvent) => a.startsAt.getTime() - b.startsAt.getTime()

/**
 * Events held in memory: the fake for use-case tests and the store behind the sample data.
 * Like the database, a delete only sets a flag and reads skip flagged rows (ADR-0007).
 */
export const createMemoryEventRepository = (
  seed: readonly CalendarEvent[] = [],
): EventRepository => {
  const rows = new Map<string, Row>(seed.map((event) => [event.id, { event, isDeleted: false }]))
  const setDeleted = (ids: readonly string[], isDeleted: boolean) => {
    ids.forEach((id) => {
      const row = rows.get(id)
      if (row) rows.set(id, { ...row, isDeleted })
    })
  }
  return {
    listLive: async () =>
      [...rows.values()]
        .filter((row) => !row.isDeleted)
        .map((row) => row.event)
        .sort(byStart),
    findById: async (id) => {
      const row = rows.get(id)
      return row && !row.isDeleted ? row.event : null
    },
    add: async (event) => {
      rows.set(event.id, { event, isDeleted: false })
    },
    update: async (event) => {
      const row = rows.get(event.id)
      if (row) rows.set(event.id, { ...row, event })
    },
    softDelete: async (ids) => setDeleted(ids, true),
    restore: async (ids) => setDeleted(ids, false),
  }
}
