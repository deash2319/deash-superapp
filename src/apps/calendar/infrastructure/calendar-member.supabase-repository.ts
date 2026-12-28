import { z } from 'zod'
import type { MemberRepository } from '../application/calendar-member.repository'
import { calendarDbError, type CalendarDb } from './calendar-household.supabase-repository'
import { pickColumn } from './calendar.mappers'

const profilesSchema = z.array(z.object({ id: z.string(), display_name: z.string() }))

/** The household's people with their names, from `core.household_members` and `core.profiles`. */
export const createSupabaseMemberRepository = ({
  client,
  householdId,
}: Pick<CalendarDb, 'client' | 'householdId'>): MemberRepository => ({
  listMembers: async () => {
    const members = await client
      .schema('core')
      .from('household_members')
      .select('user_id')
      .eq('household_id', householdId)
      .eq('is_deleted', false)
      .order('created_at')
    if (members.error) throw calendarDbError('list members', members.error)
    const ids = pickColumn(members.data, 'user_id')
    if (ids.length === 0) return []

    const profiles = await client
      .schema('core')
      .from('profiles')
      .select('id, display_name')
      .in('id', ids)
      .eq('is_deleted', false)
    if (profiles.error) throw calendarDbError('list member names', profiles.error)
    const names = new Map(
      profilesSchema.parse(profiles.data).map((profile) => [profile.id, profile.display_name]),
    )
    // Someone without a profile yet still gets a badge; setUpBadges names it "me".
    return ids.map((id) => ({ id, name: names.get(id) ?? '' }))
  },
})
