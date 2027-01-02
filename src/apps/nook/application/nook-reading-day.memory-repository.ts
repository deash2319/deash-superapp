import type { ReadingDay } from '../domain/nook-streak.entity'
import type { ReadingDayRepository } from './nook-reading-day.repository'

/** Days read, held in memory: for tests and the sample library (ADR-0007). */
export const createMemoryReadingDayRepository = (
  personId: string,
  seed: readonly ReadingDay[] = [],
): ReadingDayRepository => {
  const days = [...seed]
  return {
    list: async () => [...days],
    mark: async (readOn) => {
      if (days.some((day) => day.ownerId === personId && day.readOn === readOn)) return
      days.push({ ownerId: personId, readOn })
    },
  }
}
