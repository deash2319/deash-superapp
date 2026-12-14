import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { findCalendarHouseholdId } from '../infrastructure/calendar-household.supabase-repository'
import {
  addEventAction,
  deleteEventsAction,
  loadCalendarAction,
  markSeenAction,
  restoreEventsAction,
  saveBadgeAction,
  saveEventAction,
  skipDayAction,
  unskipDayAction,
} from './calendar-data.actions'
import { createLiveCalendarContainer } from './calendar-live.container'

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('../infrastructure/calendar-household.supabase-repository', () => ({
  findCalendarHouseholdId: vi.fn(),
}))
vi.mock('./calendar-live.container', () => ({ createLiveCalendarContainer: vi.fn() }))

const ok = { ok: true, value: undefined }
const calendar = {
  load: vi.fn(async () => ({ ok: true, value: 'calendar' })),
  addEvent: vi.fn(async () => ok),
  saveEvent: vi.fn(async () => ok),
  deleteEvents: vi.fn(async () => ok),
  restoreEvents: vi.fn(async () => ok),
  skipDay: vi.fn(async () => ok),
  unskipDay: vi.fn(async () => ok),
  saveBadge: vi.fn(async () => ok),
  markSeen: vi.fn(async () => ok),
}
const client = { auth: { getClaims: vi.fn() } }

const signIn = (userId: string | null, householdId: string | null = 'h1') => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' })
  client.auth.getClaims.mockResolvedValue({ data: userId ? { claims: { sub: userId } } : null })
  vi.mocked(createClient).mockResolvedValue(client as never)
  vi.mocked(findCalendarHouseholdId).mockResolvedValue(householdId)
  vi.mocked(createLiveCalendarContainer).mockReturnValue(calendar as never)
}

const SG = 'Asia/Singapore'

beforeEach(() => {
  vi.clearAllMocks()
  signIn('u1')
})

describe('the calendar’s server actions', () => {
  it('load as the signed-in person, in their household and time zone', async () => {
    await expect(loadCalendarAction(SG)).resolves.toEqual({ ok: true, value: 'calendar' })
    expect(findCalendarHouseholdId).toHaveBeenCalledWith(client, 'u1')
    expect(createLiveCalendarContainer).toHaveBeenCalledWith({
      client,
      householdId: 'h1',
      userId: 'u1',
      timeZone: SG,
    })
  })

  it('pass each change to its use case', async () => {
    const occurrence = { id: 'e1', day: '2026-08-14' }
    await addEventAction(SG, { id: 'e1', draft: {} as never })
    await saveEventAction(SG, { id: 'e1', draft: {} as never })
    await deleteEventsAction(SG, ['e1'])
    await restoreEventsAction(SG, ['e1'])
    await skipDayAction(SG, occurrence)
    await unskipDayAction(SG, occurrence)
    await saveBadgeAction(SG, { id: 'b1', change: { name: 'd' } })
    await markSeenAction(SG, ['e1'])
    expect(calendar.addEvent).toHaveBeenCalledWith({ id: 'e1', draft: {} })
    expect(calendar.saveEvent).toHaveBeenCalledWith({ id: 'e1', draft: {} })
    expect(calendar.deleteEvents).toHaveBeenCalledWith(['e1'])
    expect(calendar.restoreEvents).toHaveBeenCalledWith(['e1'])
    expect(calendar.skipDay).toHaveBeenCalledWith(occurrence)
    expect(calendar.unskipDay).toHaveBeenCalledWith(occurrence)
    expect(calendar.saveBadge).toHaveBeenCalledWith({ id: 'b1', change: { name: 'd' } })
    expect(calendar.markSeen).toHaveBeenCalledWith(['e1'])
  })

  it('refuse a time zone that does not exist', async () => {
    await expect(loadCalendarAction('Mars/Olympus')).resolves.toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(createClient).not.toHaveBeenCalled()
  })

  it('refuse someone signed out, or a deployment without Supabase', async () => {
    signIn(null)
    await expect(deleteEventsAction(SG, ['e1'])).resolves.toEqual({
      ok: false,
      error: 'signed-out',
    })
    vi.mocked(supabaseEnv).mockReturnValue(null)
    await expect(loadCalendarAction(SG)).resolves.toEqual({ ok: false, error: 'signed-out' })
    expect(calendar.deleteEvents).not.toHaveBeenCalled()
  })

  it('refuse someone in no household', async () => {
    signIn('u1', null)
    await expect(loadCalendarAction(SG)).resolves.toEqual({ ok: false, error: 'no-household' })
    expect(createLiveCalendarContainer).not.toHaveBeenCalled()
  })
})
