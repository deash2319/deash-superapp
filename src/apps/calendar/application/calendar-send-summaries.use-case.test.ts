import { beforeEach, describe, expect, it, vi } from 'vitest'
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
    const run = await sendSummaries({ summaries, notify, timeZone: SG })('today', morning)
    expect(run).toEqual({ households: 1, empty: 0, sent: 2, phones: 2 })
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
    await sendSummaries({ summaries, notify, timeZone: SG })('week', night)
    expect(notify.mock.calls[0]?.[1]).toMatchObject({
      title: 'Next 7 days: 1 plan',
      body: 'Wed 16 Dec: 9am gym (us)',
    })
  })

  it('sends nothing to a household with nothing on', async () => {
    const summaries = createMemorySummaryRepository([home([])])
    const run = await sendSummaries({ summaries, notify, timeZone: SG })('today', morning)
    expect(run).toEqual({ households: 1, empty: 1, sent: 0, phones: 0 })
    expect(notify).not.toHaveBeenCalled()
    expect(summaries.sent()).toEqual([])
  })

  it('sends each summary once a day, even when the job runs twice', async () => {
    const summaries = createMemorySummaryRepository([home([event({})])])
    const send = sendSummaries({ summaries, notify, timeZone: SG })
    await send('today', morning)
    const again = await send('today', morning)
    expect(again.sent).toBe(0)
    expect(notify).toHaveBeenCalledTimes(2)
    expect(summaries.sent().map((s) => s.forDate)).toEqual(['2026-12-15', '2026-12-15'])
  })

  it('counts people with no phones as sent but reaching none', async () => {
    notify.mockResolvedValue({ sent: 0, gone: 0, failed: 0 })
    const summaries = createMemorySummaryRepository([home([event({})])])
    const run = await sendSummaries({ summaries, notify, timeZone: SG })('today', morning)
    expect(run).toMatchObject({ sent: 2, phones: 0 })
  })
})
