import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import type { HubMember } from '@/lib/hub-context/hub-context.entity'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import type { MoneyPeople } from '../application/money.ports'
import { fromLocalDateTime, monthOf } from '../domain/money-month.entity'
import {
  createSupabaseMoneyContainer,
  type MoneyContainer,
  type MoneyStart,
} from './money.container'

/** You and your partner, named for the screens, from the members the hub already read. */
export const moneyPeopleOf = (members: HubMember[], userId: string): MoneyPeople => {
  const me = members.find((member) => member.id === userId)
  const partner = members.find((member) => member.id !== userId)
  return {
    me: { id: userId, name: me?.name || 'You' },
    partner: partner ? { id: partner.id, name: partner.name || 'Partner' } : null,
  }
}

/**
 * The use cases on Supabase for whoever is signed in, or null when nobody is or they belong to
 * no household. When the hub's names could not be read, you are "You" and no partner is named. The client acts as that person, never the service role, so Mine stays theirs
 * (ADR-0008). The household and names come from the viewer and the hub, with no reads of
 * their own (ADR-0015).
 */
export const getSignedInMoney = async (): Promise<MoneyContainer | null> => {
  const viewer = await getViewer()
  if (!viewer.ok) return null
  // Names are decoration: if the hub could not read them, Money still opens, as "You".
  const hub = await getHubContext()
  const { client, householdId, userId } = viewer.value
  return createSupabaseMoneyContainer(client, {
    householdId,
    people: moneyPeopleOf(hub?.members ?? [], userId),
  })
}

/**
 * The overview for the phone's month, read in the layout. Null when nobody is signed in or the phone's time zone is not known yet (first visit): the store
 * then loads from the browser as before.
 */
export const loadMoneyStart = async (): Promise<MoneyStart | null> => {
  const timeZone = await getPhoneTimeZone()
  if (!timeZone) return null
  const app = await getSignedInMoney()
  if (!app) return null
  const starters = await app.addStarterCategories()
  if (!starters.ok) return null
  const todayText = wallClockIn(timeZone)
  const today = fromLocalDateTime(todayText)
  if (!today) return null
  const overview = await app.getOverview({ month: monthOf(today), today })
  return { overview, today: todayText }
}
