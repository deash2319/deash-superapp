import { z } from 'zod'
import type { Result } from '@/lib/result'
import { badgeChangeSchema, type BadgeChange } from '../domain/calendar-badge.entity'
import type { CalendarError } from '../domain/calendar.constants'
import type { BadgeRepository } from './calendar-badge.repository'

export type SaveBadgeInput = { id: string; change: BadgeChange }

const saveBadgeSchema = z.object({ id: z.string().min(1), change: badgeChangeSchema })

type SaveBadgeDeps = { badges: BadgeRepository }

/** Renames a badge or changes its colour, for both people. */
export const saveBadge =
  ({ badges }: SaveBadgeDeps) =>
  async (input: SaveBadgeInput): Promise<Result<void, CalendarError>> => {
    const parsed = saveBadgeSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const badge = (await badges.listLive()).find((item) => item.id === parsed.data.id)
    if (!badge) return { ok: false, error: 'not-found' }
    await badges.update({ ...badge, ...parsed.data.change })
    return { ok: true, value: undefined }
  }
