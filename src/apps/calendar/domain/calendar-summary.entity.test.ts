import { describe, expect, it } from 'vitest'
import type { Badge } from './calendar-badge.entity'
import type { CalendarEvent } from './calendar-event.entity'
import { SUMMARY_MAX_LENGTH } from './calendar.constants'
import {
  dueSummaryKinds,
  occursOnDayKey,
  shiftDayKey,
  summaryDayKeys,
  summaryDayLabel,
  summaryItems,
  summaryMessage,
  TEST_SUMMARY,
  zonedClock,
  type SummaryItem,
} from './calendar-summary.entity'

const SG = 'Asia/Singapore'

const event = (overrides: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'e1',
  title: 'dinner',
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  // 7pm on Tue 16 Dec in Singapore.
  startsAt: new Date('2026-12-16T11:00:00Z'),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
})

const badges: Badge[] = [
  { id: 'us', memberId: null, name: 'us', colour: '#ffdda2', position: 2 },
  { id: 'deon', memberId: 'd', name: 'deon', colour: '#5B5FEF', position: 1 },
]

// Singapore midnight is 16:00 UTC the day before.
const sgMidnight = (key: string) => new Date(`${shiftDayKey(key, -1)}T16:00:00Z`)

describe('zonedClock', () => {
  it('reads the day and time on the given clock, not UTC', () => {
    expect(zonedClock(new Date('2026-12-14T23:30:00Z'), SG)).toEqual({
      day: '2026-12-15',
      hour: 7,
      minute: 30,
    })
  })
})

describe('shiftDayKey', () => {
  it('moves across months and years', () => {
    expect(shiftDayKey('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDayKey('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('summaryDayKeys', () => {
  it("is today's date in Singapore for the morning summary", () => {
    expect(summaryDayKeys('today', new Date('2026-12-14T23:30:00Z'), SG)).toEqual(['2026-12-15'])
  })

  it('is the 7 days after today for the night summary', () => {
    expect(summaryDayKeys('week', new Date('2026-12-15T13:00:00Z'), SG)).toEqual([
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
    ])
  })
})

describe('occursOnDayKey', () => {
  it('places a timed event on its Singapore day', () => {
    // 1am on the 17th in Singapore is still the 16th in UTC.
    const late = event({ startsAt: new Date('2026-12-16T17:00:00Z') })
    expect(occursOnDayKey(late, '2026-12-17', SG)).toBe(true)
    expect(occursOnDayKey(late, '2026-12-16', SG)).toBe(false)
  })

  it('covers every day of an all-day event', () => {
    const trip = event({
      isAllDay: true,
      startsAt: sgMidnight('2026-09-03'),
      endsAt: sgMidnight('2026-09-07'),
    })
    expect(occursOnDayKey(trip, '2026-09-02', SG)).toBe(false)
    expect(occursOnDayKey(trip, '2026-09-05', SG)).toBe(true)
    expect(occursOnDayKey(trip, '2026-09-07', SG)).toBe(true)
    expect(occursOnDayKey(trip, '2026-09-08', SG)).toBe(false)
  })

  it('repeats weekly on the same weekday, until its last day, minus skipped days', () => {
    const weekly = event({
      recurrence: 'weekly',
      recursUntil: sgMidnight('2026-12-30'),
      skippedDates: ['2026-12-23'],
    })
    expect(occursOnDayKey(weekly, '2026-12-09', SG)).toBe(false)
    expect(occursOnDayKey(weekly, '2026-12-16', SG)).toBe(true)
    expect(occursOnDayKey(weekly, '2026-12-17', SG)).toBe(false)
    expect(occursOnDayKey(weekly, '2026-12-23', SG)).toBe(false)
    expect(occursOnDayKey(weekly, '2026-12-30', SG)).toBe(true)
    expect(occursOnDayKey(weekly, '2027-01-06', SG)).toBe(false)
  })

  it.each([
    ['daily', '2026-12-20', true],
    ['monthly', '2027-01-16', true],
    ['monthly', '2027-01-17', false],
    ['yearly', '2027-12-16', true],
    ['yearly', '2027-11-16', false],
  ] as const)('repeats %s', (recurrence, key, expected) => {
    expect(occursOnDayKey(event({ recurrence }), key, SG)).toBe(expected)
  })
})

describe('summaryDayLabel', () => {
  it('reads like "Wed 16 Dec"', () => {
    expect(summaryDayLabel('2026-12-16')).toBe('Wed 16 Dec')
  })
})

describe('summaryItems', () => {
  it('lists each day in order: all day, then am, then by time, then pm', () => {
    const items = summaryItems(
      [
        event({ id: 'late', title: 'dinner', startsAt: new Date('2026-12-16T11:00:00Z') }),
        event({
          id: 'end',
          title: 'gym',
          badgeId: 'deon',
          startsAt: new Date('2026-12-16T02:00:00Z'),
          endsAt: new Date('2026-12-16T03:30:00Z'),
        }),
        event({ id: 'pm', title: 'bump in', dayPeriod: 'pm', startsAt: sgMidnight('2026-12-16') }),
        event({ id: 'am', title: 'errands', dayPeriod: 'am', startsAt: sgMidnight('2026-12-16') }),
        event({ id: 'all', title: 'day off', isAllDay: true, startsAt: sgMidnight('2026-12-16') }),
      ],
      badges,
      ['2026-12-16'],
      SG,
    )
    expect(items.map(({ time, title, badge }) => `${time} ${title} ${badge}`)).toEqual([
      'all day day off us',
      'am errands us',
      '10am–11:30am gym deon',
      'pm bump in us',
      '7pm dinner us',
    ])
  })

  it('lists a trip once, on its first day in the summary, with its last day', () => {
    const trip = event({
      title: 'korea',
      isAllDay: true,
      startsAt: sgMidnight('2026-12-16'),
      endsAt: sgMidnight('2026-12-18'),
    })
    const items = summaryItems([trip], badges, ['2026-12-16', '2026-12-17'], SG)
    expect(items).toEqual([
      { day: '2026-12-16', time: 'all day to Fri 18 Dec', title: 'korea', badge: 'us' },
    ])
  })

  it('lists a repeat on every day it falls on', () => {
    const daily = event({ recurrence: 'daily' })
    expect(summaryItems([daily], badges, ['2026-12-16', '2026-12-17'], SG)).toHaveLength(2)
  })

  it('leaves the badge empty when it is unknown', () => {
    expect(summaryItems([event({ badgeId: 'gone' })], badges, ['2026-12-16'], SG)[0]?.badge).toBe(
      '',
    )
  })
})

describe('summaryMessage', () => {
  const item = (title: string, badge = 'us'): SummaryItem => ({
    day: '2026-12-16',
    time: '7pm',
    title,
    badge,
  })

  it('sends nothing on a day with no plans', () => {
    expect(summaryMessage('today', [])).toBeNull()
    expect(summaryMessage('week', [])).toBeNull()
  })

  it("lists today's plans with their badge", () => {
    expect(summaryMessage('today', [item('dinner'), item('call', '')])).toEqual({
      title: 'Today: 2 plans',
      body: '7pm dinner (us)\n7pm call',
      url: '/calendar',
      tag: 'calendar-summary-today',
    })
  })

  it('puts the day in front of each plan for the week', () => {
    expect(summaryMessage('week', [item('dinner')])).toMatchObject({
      title: 'Next 7 days: 1 plan',
      body: 'Wed 16 Dec: 7pm dinner (us)',
      tag: 'calendar-summary-week',
    })
  })

  it('cuts a long list and says how many more there are', () => {
    const many = Array.from({ length: 18 }, (_, index) => item(`plan ${index}`))
    const message = summaryMessage('today', many)
    expect(message?.title).toBe('Today: 18 plans')
    expect(message?.body.split('\n')).toHaveLength(16)
    expect(message?.body.endsWith('+3 more')).toBe(true)
  })

  it('lists only as many plans as fit in one notification', () => {
    const busy = Array.from({ length: 10 }, (_, index) => item(`dinner with friends ${index}`))
    const message = summaryMessage('week', busy)
    const lines = message?.body.split('\n') ?? []
    expect(message?.title).toBe('Next 7 days: 10 plans')
    expect(message?.body.length).toBeLessThanOrEqual(SUMMARY_MAX_LENGTH)
    // Whole plans only, and the ones left out are counted.
    expect(lines.slice(0, -1).every((text) => /friends \d \(us\)$/.test(text))).toBe(true)
    expect(lines.at(-1)).toBe(`+${10 - (lines.length - 1)} more`)
  })

  it('cuts a single plan that is too long by itself', () => {
    const [only, first] = [
      summaryMessage('today', [item('x'.repeat(400))]),
      summaryMessage('today', [item('x'.repeat(400)), item('call')]),
    ]
    expect(only?.body).toHaveLength(SUMMARY_MAX_LENGTH)
    expect(only?.body.endsWith('…')).toBe(true)
    expect(first?.body).toHaveLength(SUMMARY_MAX_LENGTH)
    expect(first?.body.endsWith('…\n+1 more')).toBe(true)
  })
})

it('has a test message that says when summaries come', () => {
  expect(TEST_SUMMARY.body).toContain('7:30 AM')
  expect(TEST_SUMMARY.body).toContain('9 PM')
})

describe('dueSummaryKinds', () => {
  const at = (iso: string, zone: string) => dueSummaryKinds(new Date(iso), zone)

  it('is time for today at 7:30 AM and the week at 9 PM, for an hour, on that clock', () => {
    expect(at('2026-12-14T23:29:00Z', 'Asia/Singapore')).toEqual([])
    expect(at('2026-12-14T23:30:00Z', 'Asia/Singapore')).toEqual(['today'])
    expect(at('2026-12-15T00:29:00Z', 'Asia/Singapore')).toEqual(['today'])
    expect(at('2026-12-15T00:30:00Z', 'Asia/Singapore')).toEqual([])
    expect(at('2026-12-15T13:00:00Z', 'Asia/Singapore')).toEqual(['week'])
    expect(at('2026-12-15T13:00:00Z', 'Europe/London')).toEqual([])
  })

  it('comes round once a day in every time zone when looked at each half hour', () => {
    for (const zone of ['Asia/Kathmandu', 'America/St_Johns', 'Pacific/Kiritimati']) {
      const runs = Array.from({ length: 48 }, (_, index) =>
        at(new Date(Date.UTC(2026, 11, 15, 0, index * 30)).toISOString(), zone),
      )
      expect(
        runs.filter((kinds) => kinds.includes('today')),
        zone,
      ).toHaveLength(2)
      expect(
        runs.filter((kinds) => kinds.includes('week')),
        zone,
      ).toHaveLength(2)
    }
  })
})
