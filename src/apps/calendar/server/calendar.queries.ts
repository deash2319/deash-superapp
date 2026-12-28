import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import { createMemoryMemberRepository } from '../application/calendar-member.memory-repository'
import { createLiveCalendarContainer } from './calendar-live.container'
import type { CalendarData } from './calendar.container'

/**
 * The calendar's first screen, read on the server in the layout (ADR-0015). Null when nobody
 * is signed in, they are in no household, or the phone's time zone is not known yet (first
 * visit): the store then loads from the browser as before. A new household's badges are set
 * up from the hub's members, so no member tables are read here.
 */
export const loadCalendarStart = async (): Promise<CalendarData | null> => {
  const [viewer, timeZone] = await Promise.all([getViewer(), getPhoneTimeZone()])
  if (!viewer.ok || !timeZone) return null
  const hub = await getHubContext()
  const members = hub
    ? createMemoryMemberRepository(hub.members.map(({ id, name }) => ({ id, name })))
    : undefined
  const { client, householdId, userId } = viewer.value
  const result = await createLiveCalendarContainer(
    { client, householdId, userId, timeZone },
    members,
  ).load()
  return result.ok ? result.value : null
}
