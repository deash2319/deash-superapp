import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { calendarCountdownWidget } from './calendar-countdown.widget'
import { calendarNextDaysWidget } from './calendar-next-days.widget'
import { calendarNextEventWidget } from './calendar-next-event.widget'

const db = vi.hoisted(() => ({ events: [] as unknown[] }))
vi.mock('../../server/calendar-read.queries', () => ({
  loadCalendarRead: async () => ({
    userId: 'me',
    badges: [{ id: 'us', memberId: null, name: 'us', colour: '#ffdda2', position: 0 }],
    events: db.events,
  }),
}))
vi.mock('@/lib/hub-widgets/hub-widget-day', () => ({
  getWidgetDay: async () => ({
    now: new Date('2026-12-28T07:00:00Z'),
    timeZone: 'Asia/Singapore',
    today: '2026-12-28',
  }),
}))

const event = (title: string, startsAt: string): CalendarEvent => ({
  id: title,
  title,
  badgeId: 'us',
  isAllDay: false,
  dayPeriod: null,
  startsAt: new Date(startsAt),
  endsAt: null,
  recurrence: null,
  recursUntil: null,
  skippedDates: [],
  location: null,
  notes: null,
  link: null,
  createdBy: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
})

beforeEach(() => {
  db.events = []
})

describe('Next event', () => {
  it('says what, when and for whom', async () => {
    db.events = [event('dinner', '2026-12-29T11:00:00Z')]
    render(await calendarNextEventWidget.Body())
    const link = screen.getByRole('link', { name: /dinner/ })
    expect(link).toHaveTextContent('Tomorrow · 7pm · us')
    expect(link).toHaveAttribute('href', '/calendar')
  })

  it('invites you to add something to an empty calendar', async () => {
    render(await calendarNextEventWidget.Body())
    expect(screen.getByText('Nothing planned yet')).toBeInTheDocument()
  })
})

describe('Next 14 days', () => {
  it('opens each day in Calendar, and says how many plans it has', async () => {
    db.events = [event('dinner', '2026-12-29T11:00:00Z'), event('show', '2026-12-29T13:00:00Z')]
    render(await calendarNextDaysWidget.Body())
    expect(screen.getAllByRole('link')).toHaveLength(14)
    expect(screen.getByRole('link', { name: 'Today, nothing planned' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tue 29 Dec, 2 plans' })).toHaveAttribute(
      'href',
      '/calendar/month?day=2026-12-29',
    )
  })
})

describe('Countdown', () => {
  it('starts with nothing picked, and offers what is coming in its settings', async () => {
    db.events = [event('big trip', '2027-01-06T02:00:00Z')]
    const { unmount } = render(await calendarCountdownWidget.Body())
    expect(screen.getByRole('button', { name: 'Pick an event' })).toBeInTheDocument()
    unmount()
    render(await calendarCountdownWidget.Settings?.())
    expect(screen.getByRole('button', { name: /big trip/ })).toHaveTextContent('Wed 6 Jan')
  })
})
