import type { SeenRepository } from './calendar-seen.repository'

/** One person's seen events, held in memory for tests and the sample data. */
export const createMemorySeenRepository = (seed: readonly string[] = []): SeenRepository => {
  const seen = new Set(seed)
  return {
    listSeenEventIds: async () => [...seen],
    markSeen: async (eventIds) => {
      eventIds.forEach((id) => seen.add(id))
    },
  }
}
