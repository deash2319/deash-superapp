import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pushMessageSchema } from '@/lib/push/push.entity'
import type { CalendarEvent } from '../domain/calendar-event.entity'
import { sendSummaries } from './calendar-send-summaries.use-case'
import { createMemorySummaryRepository } from './calendar-summary.memory-repository'
import type { SummaryHousehold, SummaryNotifier } from './calendar-summary.repository'

const SG = 'Asia/Singapore'
// 7:30 AM on Tue 15 Dec in Singapore, and 9 PM the same day.
const morning = new Date('2026-12-14T23:30:00Z')
const night = new Date('2026-12-15T13:00:00Z')

const event = (overrides: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e1',
  title: 'dinner',
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date('2026-12-15T11:00:00Z'),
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

const home = (events: CalendarEvent[]): SummaryHousehold => ({
  id: 'h1',
  memberIds: ['ashleigh', 'deon'],
  badges: [{ id: 'us', memberId: null, name: 'us', colour: '#ffdda2', position: 0 }],
  events,
})

let notify: ReturnType<typeof vi.fn<SummaryNotifier>>
beforeEach(() => {
  notify = vi.fn<SummaryNotifier>().mockResolvedValue({ sent: 1, gone: 0, failed: 0 })
})

describe('sendSummaries', () => {
  it("sends today's plans to both people in the morning", async () => {
    const summaries = createMemorySummaryRepository([home([event({})])])
    const run = await sendSummaries({ summaries, notify, defaultTimeZone: SG })(['today'], morning)
    expect(run).toEqual({ households: 1, empty: 0, sent: 2, phones: 2, failed: 0 })
    expect(notify).toHaveBeenCalledWith('ashleigh', {
      title: 'Today: 1 plan',
      body: '7pm dinner (us)',
      url: '/calendar',
      tag: 'calendar-summary-today',
    })
    expect(notify.mock.calls.map(([userId]) => userId)).toEqual(['ashleigh', 'deon'])
  })

  it('sends the next 7 days at night, leaving out today', async () => {
    const tomorrow = event({ id: 'e2', title: 'gym', startsAt: new Date('2026-12-16T01:00:00Z') })
    const summaries = createMemorySummaryRepository([home([event({}), tomorrow])])
    await sendSummaries({ summaries, notify, defaultTimeZone: SG })(['week'], night)
    expect(notify.mock.calls[0]?.[1]).toMatchObject({
      title: 'Next 7 days: 1 plan',
      body: 'Wed 16 Dec: 9am gym (us)',
    })
  })

  it('sends nothing to a household with nothing on', async () => {
    const summaries = createMemorySummaryRepository([home([])])
    const run = await sendSummaries({ summaries, notify, defaultTimeZone: SG })(['today'], morning)
    expect(run).toEqual({ households: 1, empty: 1, sent: 0, phones: 0, failed: 0 })
    expect(notify).not.toHaveBeenCalled()
    expect(summaries.sent()).toEqual([])
  })

  it('sends each summary once a day, even when the job runs twice', async () => {
    const summaries = createMemorySummaryRepository([home([event({})])])
    const send = sendSummaries({ summaries, notify, defaultTimeZone: SG })
    await send(['today'], morning)
    const again = await send(['today'], morning)
    expect(again.sent).toBe(0)
    expect(notify).toHaveBeenCalledTimes(2)
    expect(summaries.sent().map((s) => s.forDate)).toEqual(['2026-12-15', '2026-12-15'])
  })

  it('carries on past a person it could not reach, who a later run tries again', async () => {
    const other = { ...home([event({ id: 'e9' })]), id: 'h2', memberIds: ['sam'] }
    const summaries = createMemorySummaryRepository([home([event({})]), other])
    const onError = vi.fn()
    const down = new Error('phones unreadable')
    notify.mockRejectedValueOnce(down)
    const send = sendSummaries({ summaries, notify, defaultTimeZone: SG, onError })

    expect(await send(['today'], morning)).toEqual({
      households: 2,
      empty: 0,
      sent: 2,
      phones: 2,
      failed: 1,
    })
    expect(onError).toHaveBeenCalledExactlyOnceWith(down)
    expect(notify.mock.calls.map(([userId]) => userId)).toEqual(['ashleigh', 'deon', 'sam'])

    notify.mockClear()
    expect(await send(['today'], morning)).toMatchObject({ sent: 1, failed: 0 })
    expect(notify.mock.calls.map(([userId]) => userId)).toEqual(['ashleigh'])
  })

  it('sends a week too busy for one notification', async () => {
    const busy = Array.from({ length: 12 }, (_, index) =>
      event({
        id: `e${index}`,
        title: `dinner with friends ${index}`,
        startsAt: new Date(Date.UTC(2026, 11, 16 + (index % 7), 11)),
      }),
    )
    const summaries = createMemorySummaryRepository([home(busy)])
    // The real check every message passes before it goes to a phone.
    notify.mockImplementation(async (_, message) => {
      pushMessageSchema.parse(message)
      return { sent: 1, gone: 0, failed: 0 }
    })
    const run = await sendSummaries({ summaries, notify, defaultTimeZone: SG })(['week'], night)
    expect(run).toMatchObject({ sent: 2, failed: 0 })
  })

  it('counts people with no phones as sent but reaching none', async () => {
    notify.mockResolvedValue({ sent: 0, gone: 0, failed: 0 })
    const summaries = createMemorySummaryRepository([home([event({})])])
    const run = await sendSummaries({ summaries, notify, defaultTimeZone: SG })(['today'], morning)
    expect(run).toMatchObject({ sent: 2, phones: 0 })
  })

  describe('on each person’s own clock', () => {
    const both = ['today', 'week'] as const
    const away = { deon: 'Europe/London' }

    it('sends to each person when it is time where they are', async () => {
      const summaries = createMemorySummaryRepository([home([event({})])], away)
      const send = sendSummaries({ summaries, notify, defaultTimeZone: SG })

      expect(await send(both, morning)).toMatchObject({ households: 1, sent: 1 })
      expect(notify.mock.calls.map(([userId]) => userId)).toEqual(['ashleigh'])

      // 7:30 AM in London: the 7 PM dinner in Singapore is at 11 AM there.
      expect(await send(both, new Date('2026-12-15T07:30:00Z'))).toMatchObject({ sent: 1 })
      expect(notify.mock.calls[1]).toEqual([
        'deon',
        expect.objectContaining({ title: 'Today: 1 plan', body: '11am dinner (us)' }),
      ])
    })

    it('reads no calendar when nobody is due', async () => {
      const summaries = createMemorySummaryRepository([home([event({})])], away)
      const listHouseholds = vi.spyOn(summaries, 'listHouseholds')
      const send = sendSummaries({ summaries, notify, defaultTimeZone: SG })
      expect(await send(both, new Date('2026-12-15T04:00:00Z'))).toMatchObject({ sent: 0 })
      expect(listHouseholds).not.toHaveBeenCalled()
    })
  })
})
