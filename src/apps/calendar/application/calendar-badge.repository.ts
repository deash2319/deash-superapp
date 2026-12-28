import type { Badge } from '../domain/calendar-badge.entity'

/** Where the household's badges are kept: who an event is for. */
export type BadgeRepository = {
  listLive: () => Promise<Badge[]>
  add: (badge: Badge) => Promise<void>
  /** Saves a badge's name, colour and position. */
  update: (badge: Badge) => Promise<void>
}
