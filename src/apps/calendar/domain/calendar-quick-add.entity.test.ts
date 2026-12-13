import { describe, expect, it } from 'vitest'
import type { Badge } from './calendar-badge.entity'
import type { CalendarEvent } from './calendar-event.entity'
import {
  confirmTimeGuess,
  needsAi,
  parseCancel,
  parseQuickAdd,
  parseQuickText,
  quickAddDraft,
  type QuickAdd,
} from './calendar-quick-add.entity'

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)
const badges: Badge[] = [
  { id: 'ash', memberId: 'u-ash', name: 'ash', colour: '#1f8a70', position: 0 },
  { id: 'deon', memberId: 'u-deon', name: 'deon', colour: '#5b5fef', position: 1 },
  { id: 'us', memberId: null, name: 'us', colour: '#c9a036', position: 2 },
]
const add = (text: string, selectedBadgeId = 'deon') =>
  parseQuickAdd(text, { now, selectedBadgeId, badges })

describe('parseQuickAdd: days', () => {
  it('reads a date range as an all-day event', () => {
    const p = add('beach holiday, aug 10 to aug 15')
    expect(p).toMatchObject({ title: 'beach holiday', isAllDay: true, recurrence: null })
    expect(p.startsAt).toEqual(new Date(2026, 7, 10))
    expect(p.endsAt).toEqual(new Date(2026, 7, 15))
  })

  it('reads "all day tomorrow" as one whole day', () => {
    const p = add('all day tomorrow staycation')
    expect(p).toMatchObject({ title: 'staycation', isAllDay: true })
    expect(p.startsAt).toEqual(new Date(2026, 7, 11))
  })

  it('reads weekdays, "next" weekdays and dates already past', () => {
    expect(add('dentist friday 3pm').startsAt).toEqual(new Date(2026, 7, 14, 15))
    expect(add('dentist monday 3pm').startsAt).toEqual(new Date(2026, 7, 17, 15))
    expect(add('dentist next friday 3pm').startsAt).toEqual(new Date(2026, 7, 21, 15))
    expect(add('cny 1st feb').startsAt).toEqual(new Date(2027, 1, 1, 9))
  })

  it('starts a day with no time at 9 am', () => {
    expect(add('pay rent tomorrow').startsAt).toEqual(new Date(2026, 7, 11, 9))
  })
})

describe('parseQuickAdd: times', () => {
  it('needs no question when am or pm is typed', () => {
    const p = add('dinner tomorrow 7:30pm')
    expect(p.startsAt).toEqual(new Date(2026, 7, 11, 19, 30))
    expect(p.timeGuess).toBeNull()
    expect(p.title).toBe('dinner')
  })

  it('treats 24-hour times as certain', () => {
    const p = add('call 1430')
    expect(p.startsAt).toEqual(new Date(2026, 7, 10, 14, 30))
    expect(p.timeGuess).toBeNull()
  })

  it('guesses small bare hours as pm and asks', () => {
    const p = add('dinner 7')
    expect(p.startsAt).toEqual(new Date(2026, 7, 10, 19))
    expect(p.timeGuess).toEqual({ kind: 'single', rawHour1: 7, min1: 0, guessedPeriod1: 'pm' })
  })

  it('splits run-together times', () => {
    expect(add('run 730').startsAt).toEqual(new Date(2026, 7, 10, 19, 30))
    expect(add('run at 0730').startsAt).toEqual(new Date(2026, 7, 10, 7, 30))
  })

  it('reads a time range and borrows am/pm across noon', () => {
    const p = add('brunch saturday 11-1pm')
    expect(p.startsAt).toEqual(new Date(2026, 7, 15, 11))
    expect(p.endsAt).toEqual(new Date(2026, 7, 15, 13))
    expect(p.timeGuess).toMatchObject({ kind: 'range', guessedPeriod1: 'am', guessedPeriod2: 'pm' })
  })

  it('pins a bare am or pm to half of the day', () => {
    const p = add('laundry tomorrow am')
    expect(p).toMatchObject({ dayPeriod: 'am', title: 'laundry' })
    expect(p.startsAt).toEqual(new Date(2026, 7, 11))
  })

  it('finds nothing yet when there is no day or time', () => {
    expect(add('buy flowers').startsAt).toBeNull()
  })
})

describe('parseQuickAdd: repeats and who', () => {
  it('reads repeats and keeps them out of the title', () => {
    const p = add('gym every monday 7am')
    expect(p).toMatchObject({ title: 'gym', recurrence: 'weekly' })
    expect(p.startsAt).toEqual(new Date(2026, 7, 17, 7))
    expect(add('rent due monthly').recurrence).toBe('monthly')
    expect(add('stretch daily').startsAt).toEqual(new Date(2026, 7, 10, 9))
  })

  it('uses the picked badge unless the text names one', () => {
    expect(add('dinner 8pm').badgeId).toBe('deon')
    expect(add('dinner 8pm for ash').badgeId).toBe('ash')
    const together = add('dinner together 8pm')
    expect(together.badgeId).toBe('us')
    expect(together.title).toBe('dinner')
  })
})

describe('confirmTimeGuess', () => {
  it('applies the chosen half of the day', () => {
    const p = add('call 9') as QuickAdd
    const fixed = confirmTimeGuess(p, 'pm', null)
    expect(fixed.startsAt).toEqual(new Date(2026, 7, 10, 21))
    expect(fixed.timeGuess).toBeNull()
  })

  it('applies both choices for a range', () => {
    const fixed = confirmTimeGuess(add('class 9-11'), 'am', 'am')
    expect(fixed.startsAt).toEqual(new Date(2026, 7, 10, 9))
    expect(fixed.endsAt).toEqual(new Date(2026, 7, 10, 11))
  })
})

describe('cancel', () => {
  const event = (id: string, title: string, startsAt: Date): CalendarEvent => ({
    id,
    title,
    badgeId: 'us',
    isAllDay: false,
    dayPeriod: null,
    startsAt,
    endsAt: null,
    recurrence: null,
    recursUntil: null,
    skippedDates: [],
    location: null,
    notes: null,
    link: null,
    createdBy: null,
    createdAt: now,
  })
  const events = [
    event('1', 'dinner with mum', new Date(2026, 7, 14, 19)),
    event('2', 'dinner date', new Date(2026, 7, 15, 19)),
  ]

  it('matches by title and day', () => {
    expect(parseCancel('cancel dinner friday', { now, events }).matches.map((e) => e.id)).toEqual([
      '1',
    ])
    expect(parseCancel('cancel dinner', { now, events }).matches).toHaveLength(2)
  })

  it('switches to cancel when the text starts with a cancel word', () => {
    expect(
      parseQuickText('remove dinner date', { now, events, badges, selectedBadgeId: 'us' }).kind,
    ).toBe('cancel')
    expect(
      parseQuickText('dinner date 8pm', { now, events, badges, selectedBadgeId: 'us' }).kind,
    ).toBe('add')
  })
})

describe('quickAddDraft', () => {
  it('waits until a date or time is found', () => {
    expect(quickAddDraft(add('beach holiday'))).toBeNull()
  })

  it('ends a one-day all-day event on its own day', () => {
    const draft = quickAddDraft(add('mum visiting all day tomorrow'))
    expect(draft).toMatchObject({ title: 'mum visiting', isAllDay: true, badgeId: 'deon' })
    expect(draft?.endsAt).toEqual(draft?.startsAt)
  })

  it('keeps a timed event open-ended', () => {
    expect(quickAddDraft(add('dinner friday 7pm for us'))).toMatchObject({
      badgeId: 'us',
      endsAt: null,
      location: null,
    })
  })
})

describe('parseQuickAdd: short weekday names', () => {
  it.each([
    ['dinner wed 7pm', new Date(2026, 7, 12, 19)],
    ['dinner tue 7pm', new Date(2026, 7, 11, 19)],
    ['dinner tues 7pm', new Date(2026, 7, 11, 19)],
    ['dinner thu 7pm', new Date(2026, 7, 13, 19)],
    ['dinner thurs 7pm', new Date(2026, 7, 13, 19)],
    ['dinner fri 7pm', new Date(2026, 7, 14, 19)],
    ['dinner sat 7pm', new Date(2026, 7, 15, 19)],
    ['dinner sun 7pm', new Date(2026, 7, 16, 19)],
    ['dinner mon 7pm', new Date(2026, 7, 17, 19)],
    ['dinner next fri 7pm', new Date(2026, 7, 21, 19)],
  ])('reads "%s"', (text, startsAt) => {
    const p = add(text)
    expect(p.startsAt).toEqual(startsAt)
    expect(p.title).toBe('dinner')
  })

  it('reads a short name after "every"', () => {
    expect(add('yoga every wed 7pm')).toMatchObject({ title: 'yoga', recurrence: 'weekly' })
  })

  it('leaves words that only start with a weekday alone', () => {
    const p = add('wedding prep monthly')
    expect(p.title).toBe('wedding prep')
    expect(add('sunset walk tomorrow 6pm').title).toBe('sunset walk')
  })
})

describe('needsAi', () => {
  const item = (id: string, title: string, startsAt: Date): CalendarEvent => ({
    id,
    title,
    badgeId: 'us',
    isAllDay: false,
    dayPeriod: null,
    startsAt,
    endsAt: null,
    recurrence: null,
    recursUntil: null,
    skippedDates: [],
    location: null,
    notes: null,
    link: null,
    createdBy: null,
    createdAt: now,
  })
  const events = [
    item('dinner-1', 'dinner', new Date(2026, 7, 14, 19)),
    item('dinner-2', 'dinner with ash', new Date(2026, 7, 15, 19)),
    item('dentist', 'dentist', new Date(2026, 7, 12, 15)),
  ]
  const route = (text: string) =>
    needsAi(text, parseQuickText(text, { now, selectedBadgeId: 'deon', badges, events }))
      ? 'ai'
      : 'rules'

  // Lines the rules read on their own stay instant and free; the rest go to the AI.
  it.each([
    ['dinner wednesday 7pm', 'rules'],
    ['dinner wed 7pm', 'rules'],
    ['beach holiday, aug 10 to aug 15', 'rules'],
    ['all day tomorrow staycation', 'rules'],
    ['gym every monday 7am', 'rules'],
    ['call mum fri 9', 'rules'],
    ['pay rent tomorrow', 'rules'],
    ['workshop fri 10 to 2', 'rules'],
    ['lunch 1pm for us', 'rules'],
    ['do laundry sat', 'rules'],
    ['change of plans dinner fri 8pm', 'ai'],
    ['cancel dentist', 'rules'],
    ['cancel dentist wednesday', 'rules'],
    ['delete dentist', 'rules'],
    ['dinner', 'ai'],
    ['dinner with the team', 'ai'],
    ['dinner the day after tomorrow 7pm', 'ai'],
    ['staycation next weekend', 'ai'],
    ['dinner tonight 8pm', 'rules'],
    ['dinner in two weeks', 'ai'],
    ['cancel dinner', 'ai'],
    ['cancel yoga', 'ai'],
    ['cancel the gym this week', 'ai'],
    ['move dinner to saturday', 'ai'],
    ['move the dentist to 4pm', 'ai'],
    ['reschedule dentist to next week', 'ai'],
    ['postpone dinner by an hour', 'ai'],
    ['push back dinner to 8', 'ai'],
    ['rename dentist to dental cleaning', 'ai'],
    ['what do we have on friday?', 'ai'],
    ['when is the dentist', 'ai'],
    ['are we free saturday night?', 'ai'],
    ['anything on this weekend', 'ai'],
    ['is there anything tomorrow', 'ai'],
    ['   ', 'rules'],
  ])('"%s" goes to the %s', (text, expected) => {
    expect(route(text)).toBe(expected)
  })
})
