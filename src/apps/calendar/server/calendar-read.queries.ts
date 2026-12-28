import 'server-only'
import { cache } from 'react'
import { getViewer } from '@/lib/auth/viewer'
import type { Badge } from '../domain/calendar-badge.entity'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { createSupabaseBadgeRepository } from '../infrastructure/calendar-badge.supabase-repository'
import { createSupabaseEventRepository } from '../infrastructure/calendar-event.supabase-repository'

/** The reader's calendar as the database lets them see it: every live event and badge. */
export type CalendarRead = { userId: string; badges: Badge[]; events: CalendarEvent[] }

/**
 * Every event and badge, read as the person asking so row-level security decides what Ask
 * and the hub's widgets see. Read once per request, however many widgets ask. Read only: unlike
 * the app's first load, it never sets up badges.
 */
export const loadCalendarRead = cache(async (timeZone: string): Promise<CalendarRead> => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error(`calendar: read failed: ${viewer.error}`)
  const db = { ...viewer.value, timeZone }
  const [badges, events] = await Promise.all([
    createSupabaseBadgeRepository(db).listLive(),
    createSupabaseEventRepository(db).listLive(),
  ])
  return { userId: viewer.value.userId, badges, events }
})
