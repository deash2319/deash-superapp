import { sortBadges, type Badge } from '../domain/calendar-badge.entity'
import type { BadgeRepository } from './calendar-badge.repository'

/** Badges held in memory: the fake for use-case tests and the store behind the sample data. */
export const createMemoryBadgeRepository = (seed: readonly Badge[] = []): BadgeRepository => {
  const rows = new Map(seed.map((badge) => [badge.id, badge]))
  return {
    listLive: async () => sortBadges([...rows.values()]),
    add: async (badge) => {
      rows.set(badge.id, badge)
    },
    update: async (badge) => {
      if (rows.has(badge.id)) rows.set(badge.id, badge)
    },
  }
}
