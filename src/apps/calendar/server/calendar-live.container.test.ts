import { describe, expect, it } from 'vitest'
import { createCalendarSupabaseFake, didCall } from '../infrastructure/calendar-supabase.fake'
import { createLiveCalendarContainer } from './calendar-live.container'

describe('the live calendar', () => {
  it('runs the use cases on Supabase: loading sets up badges and reads the calendar', async () => {
    const badges = [
      { id: 'b1', member_id: 'u1', name: 'deon', colour: '#5B5FEF', position: 0 },
      { id: 'b2', member_id: null, name: 'us', colour: '#C9A036', position: 1 },
    ]
    const { client, queries } = createCalendarSupabaseFake({
      'calendar.badges': { data: badges },
      'calendar.events': { data: [] },
      'calendar.event_seen': { data: [] },
      'core.household_members': { data: [{ user_id: 'u1' }] },
      'core.user_app_prefs': { data: [{ laptop_layout: 'phone', shows_free_evenings: false }] },
      'core.profiles': { data: [{ id: 'u1', display_name: 'Deon' }] },
    })
    const calendar = createLiveCalendarContainer({
      client,
      householdId: 'h1',
      userId: 'u1',
      timeZone: 'Asia/Singapore',
    })

    const loaded = await calendar.load()

    expect(loaded).toEqual({
      ok: true,
      value: {
        userId: 'u1',
        badges: [
          { id: 'b1', memberId: 'u1', name: 'deon', colour: '#5B5FEF', position: 0 },
          { id: 'b2', memberId: null, name: 'us', colour: '#C9A036', position: 1 },
        ],
        events: [],
        seenEventIds: [],
        viewSettings: { laptopLayout: 'phone', showsFreeEvenings: false },
      },
    })
    // Everyone already has a badge, so nothing was added.
    expect(queries.some((query) => didCall(query, 'insert'))).toBe(false)
  })
})
