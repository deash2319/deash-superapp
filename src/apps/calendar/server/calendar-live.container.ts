import 'server-only'
import type { MemberRepository } from '../application/calendar-member.repository'
import { createSupabaseBadgeRepository } from '../infrastructure/calendar-badge.supabase-repository'
import { createSupabaseEventRepository } from '../infrastructure/calendar-event.supabase-repository'
import type { CalendarDb } from '../infrastructure/calendar-household.supabase-repository'
import { createSupabaseMemberRepository } from '../infrastructure/calendar-member.supabase-repository'
import { createSupabaseSeenRepository } from '../infrastructure/calendar-seen.supabase-repository'
import { createSupabaseViewSettingsRepository } from '../infrastructure/calendar-view-settings.supabase-repository'
import { createCalendarContainer } from './calendar.container'

/**
 * The same use cases as sample mode, on the Supabase repositories: what the server actions run.
 * Built per request, because the database client acts as whoever is signed in. `members` can come
 * from the hub context instead of the member tables (the layout's first load does that).
 */
export const createLiveCalendarContainer = (db: CalendarDb, members?: MemberRepository) =>
  createCalendarContainer(
    {
      events: createSupabaseEventRepository(db),
      badges: createSupabaseBadgeRepository(db),
      seen: createSupabaseSeenRepository(db),
      settings: createSupabaseViewSettingsRepository(db),
      members: members ?? createSupabaseMemberRepository(db),
    },
    { userId: db.userId },
  )
