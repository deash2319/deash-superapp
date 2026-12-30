import { describe, expect, it } from 'vitest'
import type { Badge } from './calendar-badge.entity'
import { clashesWith, clashLabel } from './calendar-clash.entity'
import type { CalendarEvent, EventDraft } from './calendar-event.entity'

// Wednesday 12 August 2026, noon.
const now = new Date(2026, 7, 12, 12)
const at = (day: number, hour: number, minutes = 0) => new Date(2026, 7, day, hour, minutes)

const badges: Badge[] = [
  { id: 'ash', memberId: 'user-ash', name: 'ash', colour: '#1f8a70', position: 0 },
  { id: 'deon', memberId: 'user-deon', name: 'deon', colour: '#5b5fef', position: 1 },
  { id: 'us', memberId: null, name: 'us', colour: '#c9a036', position: 2 },
]

const draft = (
  startsAt: Date,
  endsAt: Date | null,
  more: Partial<EventDraft> = {},
): EventDraft => ({
  title: 'plan',
  badgeId: 'deon',
  isAllDay: false,
  dayPeriod: null,
  startsAt,
  endsAt,
  recurrence: null,
  recursUntil: null,
  location: null,
  notes: null,
  link: null,
  ...more,
})

const event = (
  title: string,
  startsAt: Date,
  endsAt: Date | null,
  more: Partial<CalendarEvent> = {},
): CalendarEvent => ({
  ...draft(startsAt, endsAt),
  id: title,
  title,
  skippedDates: [],
  createdBy: null,
  createdAt: startsAt,
  ...more,
})

const dinner = event('dinner', at(14, 19), at(14, 21))

const clash = (plan: EventDraft, events: CalendarEvent[], more = {}) =>
  clashesWith(plan, { events, badges, now, ...more })

describe('clashesWith', () => {
  it('finds a timed event that overlaps, and nothing beside it', () => {
    expect(clash(draft(at(14, 20), at(14, 22)), [dinner])?.event.title).toBe('dinner')
    expect(clash(draft(at(14, 19, 30), at(14, 20)), [dinner])?.event.title).toBe('dinner')
    expect(clash(draft(at(15, 20), at(15, 22)), [dinner])).toBeNull()
  })

  it('lets one end when the other starts', () => {
    expect(clash(draft(at(14, 18), at(14, 19)), [dinner])).toBeNull()
    expect(clash(draft(at(14, 21), at(14, 22)), [dinner])).toBeNull()
  })

  it('counts an hour for either one that has no end', () => {
    expect(clash(draft(at(14, 18, 30), null), [dinner])).not.toBeNull()
    expect(clash(draft(at(14, 18), null), [dinner])).toBeNull()
    const dentist = event('dentist', at(14, 10), null)
    expect(clash(draft(at(14, 10, 45), at(14, 12)), [dentist])).not.toBeNull()
    expect(clash(draft(at(14, 11), at(14, 12)), [dentist])).toBeNull()
  })

  it('never counts am, pm or all day, on either side', () => {
    const untimed = [
      event('trip', at(14, 0), at(16, 0), { isAllDay: true }),
      event('call', at(14, 0), null, { dayPeriod: 'pm' }),
    ]
    expect(clash(draft(at(14, 20), at(14, 22)), untimed)).toBeNull()
    expect(clash(draft(at(14, 0), at(14, 0), { isAllDay: true }), [dinner])).toBeNull()
    expect(clash(draft(at(14, 0), null, { dayPeriod: 'pm' }), [dinner])).toBeNull()
  })

  it('compares with the same badge and the shared one, and for the shared one with everyone', () => {
    const theirs = { ...dinner, badgeId: 'ash' }
    const ours = { ...dinner, badgeId: 'us' }
    const plan = draft(at(14, 20), at(14, 22))
    expect(clash(plan, [theirs])).toBeNull()
    expect(clash(plan, [ours])).not.toBeNull()
    expect(clash({ ...plan, badgeId: 'us' }, [theirs])).not.toBeNull()
    expect(clash({ ...plan, badgeId: 'us' }, [dinner])).not.toBeNull()
  })

  it('counts kiv as busy', () => {
    const kiv = { ...dinner, title: 'movie kiv' }
    expect(clash(draft(at(14, 20), at(14, 22)), [kiv])?.event.title).toBe('movie kiv')
  })

  it('leaves out the event being edited', () => {
    expect(clash(draft(at(14, 20), at(14, 22)), [dinner], { ignoreId: 'dinner' })).toBeNull()
  })

  it('meets a night that runs past midnight', () => {
    const party = event('party', at(13, 22), at(14, 2))
    expect(clash(draft(at(14, 1), at(14, 3)), [party])?.event.title).toBe('party')
    expect(clash(draft(at(13, 23), at(14, 1)), [event('run', at(14, 0, 30), null)])).not.toBeNull()
  })

  it('names the earliest of several', () => {
    const early = event('early', at(14, 18), at(14, 20))
    expect(clash(draft(at(14, 19), at(14, 22)), [dinner, early])?.event.title).toBe('early')
  })

  it('finds a repeat on the day it falls, but not on a day taken out', () => {
    const gym = event('gym', at(3, 19), at(3, 20), { recurrence: 'weekly' })
    const plan = draft(at(17, 19), at(17, 20))
    expect(clash(plan, [gym])).toMatchObject({
      event: { title: 'gym', startsAt: at(17, 19) },
      day: at(17, 0),
    })
    expect(clash(plan, [{ ...gym, skippedDates: ['2026-08-17'] }])).toBeNull()
  })

  it('looks 60 days ahead for a new repeat, and names the first clash', () => {
    const weekly = draft(at(14, 19), at(14, 20), { recurrence: 'weekly' })
    const show = (day: Date) => event('show', day, null)
    const late = show(new Date(2026, 8, 25, 19))
    expect(clash(weekly, [late, show(new Date(2026, 8, 4, 19))])?.day).toEqual(new Date(2026, 8, 4))
    expect(clash(weekly, [show(new Date(2026, 11, 4, 19))])).toBeNull()
  })

  it('looks from today on when an old repeat is edited, and past the days taken out', () => {
    const weekly = draft(new Date(2026, 5, 5, 19), null, { recurrence: 'weekly' })
    const old = event('old', new Date(2026, 5, 12, 19), null)
    expect(clash(weekly, [old])).toBeNull()
    expect(clash(weekly, [old, dinner])?.event.title).toBe('dinner')
    expect(clash(weekly, [dinner], { skippedDates: ['2026-08-14'] })).toBeNull()
  })
})

describe('clashLabel', () => {
  const label = (plan: EventDraft, events: CalendarEvent[]) => {
    const found = clash(plan, events)
    return found && clashLabel(found, plan, { badges, userId: 'user-deon' })
  }
  const plan = draft(at(14, 20), at(14, 22))

  it('says what you have and when', () => {
    expect(label(plan, [dinner])).toBe('You have dinner at 7pm')
    expect(label(plan, [{ ...dinner, badgeId: 'us' }])).toBe('You have dinner at 7pm')
  })

  it('names the other person when it is theirs', () => {
    expect(label({ ...plan, badgeId: 'us' }, [{ ...dinner, badgeId: 'ash' }])).toBe(
      'ash has dinner at 7pm',
    )
  })

  it('says kiv for a plan that is not sure yet', () => {
    expect(label(plan, [{ ...dinner, title: 'movie kiv' }])).toBe('You have movie kiv at 7pm')
  })

  it('names the day for a repeat, and the end of a night that began the day before', () => {
    expect(label({ ...plan, recurrence: 'daily' }, [dinner])).toBe(
      'You have dinner at 7pm on Fri, Aug 14',
    )
    const party = event('party', at(13, 22), at(14, 2))
    expect(label(draft(at(14, 1), at(14, 3)), [party])).toBe('You have party until 2am')
  })
})
