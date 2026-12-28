import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import { createSupabaseSummaryRepository } from './calendar-summary.supabase-repository'

const SG = 'Asia/Singapore'

const eventRow = {
  household_id: 'h1',
  id: 'e1',
  badge_id: 'b1',
  title: 'dinner',
  is_all_day: false,
  day_period: null,
  starts_at: '2026-12-15T11:00:00+00:00',
  ends_at: null,
  recurrence: null,
  recurs_until: null,
  skipped_dates: [],
  location: null,
  notes: null,
  link: null,
  created_by: null,
  created_at: '2026-12-01T00:00:00+00:00',
}
const badgeRow = {
  household_id: 'h1',
  id: 'b1',
  member_id: null,
  name: 'us',
  colour: '#ffdda2',
  position: 0,
}

const query = (fake: ReturnType<typeof createSupabaseFake>, table: string) =>
  fake.queries.find((q) => q.table === table)

describe('createSupabaseSummaryRepository', () => {
  it('reads live events that start before the span ends and reach into it', async () => {
    const fake = createSupabaseFake({
      'calendar.events': { data: [eventRow] },
      'calendar.badges': { data: [badgeRow] },
      'core.household_members': {
        data: [
          { household_id: 'h1', user_id: 'ashleigh' },
          { household_id: 'h1', user_id: 'deon' },
        ],
      },
    })
    const households = await createSupabaseSummaryRepository(fake.client).listHouseholds(
      '2026-12-16',
      '2026-12-22',
      SG,
    )
    const events = query(fake, 'events')
    expect(argsOf(events, 'eq')).toEqual(['is_deleted', false])
    // A day past Singapore's midnight after the 22nd, which is 16:00 UTC on the 22nd.
    expect(argsOf(events, 'lt')).toEqual(['starts_at', '2026-12-23T16:00:00.000Z'])
    expect(argsOf(events, 'or')).toEqual([
      'recurrence.not.is.null,starts_at.gte.2026-12-14T16:00:00.000Z,ends_at.gte.2026-12-14T16:00:00.000Z',
    ])
    expect(argsOf(query(fake, 'badges'), 'in')).toEqual(['household_id', ['h1']])
    expect(households).toHaveLength(1)
    expect(households[0]).toMatchObject({
      id: 'h1',
      memberIds: ['ashleigh', 'deon'],
      badges: [{ id: 'b1', name: 'us' }],
      events: [{ id: 'e1', title: 'dinner' }],
    })
  })

  it('reads nothing more when no household has events', async () => {
    const fake = createSupabaseFake({ 'calendar.events': { data: [] } })
    expect(
      await createSupabaseSummaryRepository(fake.client).listHouseholds(
        '2026-12-15',
        '2026-12-15',
        SG,
      ),
    ).toEqual([])
    expect(fake.queries).toHaveLength(1)
  })

  it.each([
    ['calendar.events', 'list events for summaries'],
    ['calendar.badges', 'list badges for summaries'],
    ['core.household_members', 'list members for summaries'],
  ])('throws when %s cannot be read', async (table, what) => {
    const fake = createSupabaseFake({
      'calendar.events': { data: [eventRow] },
      'calendar.badges': { data: [badgeRow] },
      'core.household_members': { data: [] },
      [table]: { error: { message: 'boom' } },
    })
    await expect(
      createSupabaseSummaryRepository(fake.client).listHouseholds('2026-12-15', '2026-12-15', SG),
    ).rejects.toThrow(what)
  })

  it('lists the time zones people saved, leaving out one it does not know', async () => {
    const fake = createSupabaseFake({
      'core.user_app_prefs': {
        data: [
          { user_id: 'deon', time_zone: 'Europe/London' },
          { user_id: 'ashleigh', time_zone: 'Mars/Olympus' },
        ],
      },
    })
    expect(await createSupabaseSummaryRepository(fake.client).listTimeZones()).toEqual(
      new Map([['deon', 'Europe/London']]),
    )
    const prefs = query(fake, 'user_app_prefs')
    expect(prefs?.calls).toContainEqual({ method: 'eq', args: ['app_slug', 'calendar'] })
    expect(prefs?.calls).toContainEqual({ method: 'eq', args: ['is_deleted', false] })
  })

  const send = { householdId: 'h1', userId: 'deon', kind: 'week', forDate: '2026-12-15' } as const

  it('records a send', async () => {
    const fake = createSupabaseFake({ 'calendar.summary_sends': {} })
    expect(await createSupabaseSummaryRepository(fake.client).claim(send)).toBe(true)
    expect(argsOf(query(fake, 'summary_sends'), 'insert')).toEqual([
      { household_id: 'h1', user_id: 'deon', kind: 'week', for_date: '2026-12-15' },
    ])
  })

  it('says no when the send was already recorded', async () => {
    const fake = createSupabaseFake({
      'calendar.summary_sends': {
        error: { message: 'duplicate', code: '23505' } as { message: string },
      },
    })
    expect(await createSupabaseSummaryRepository(fake.client).claim(send)).toBe(false)
  })

  it('throws on any other failure', async () => {
    const fake = createSupabaseFake({ 'calendar.summary_sends': { error: { message: 'boom' } } })
    await expect(createSupabaseSummaryRepository(fake.client).claim(send)).rejects.toThrow(
      'record summary',
    )
  })

  it('takes a record back, so the summary can be tried again', async () => {
    const fake = createSupabaseFake({ 'calendar.summary_sends': {} })
    await createSupabaseSummaryRepository(fake.client).release(send)
    const sends = query(fake, 'summary_sends')
    // Marked as deleted, never removed (ADR-0003).
    expect(argsOf(sends, 'update')).toEqual([{ is_deleted: true, deleted_at: expect.any(String) }])
    expect(sends?.calls.filter(({ method }) => method === 'eq').map(({ args }) => args)).toEqual([
      ['user_id', 'deon'],
      ['kind', 'week'],
      ['for_date', '2026-12-15'],
      ['is_deleted', false],
    ])
  })

  it('throws when a record cannot be taken back', async () => {
    const fake = createSupabaseFake({ 'calendar.summary_sends': { error: { message: 'boom' } } })
    await expect(createSupabaseSummaryRepository(fake.client).release(send)).rejects.toThrow(
      'take back summary',
    )
  })
})
