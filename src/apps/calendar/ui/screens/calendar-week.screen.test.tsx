import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createCalendarMocks, createEmptyCalendar } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarWeekScreen } from './calendar-week.screen'

vi.mock('next/navigation', () => import('../../../../../test/next-navigation'))

beforeEach(() => window.history.replaceState(null, '', '/calendar/week'))

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const renderWeek = (data = createCalendarMocks(now)) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarWeekScreen />
    </CalendarTestStore>,
  )

describe('CalendarWeekScreen', () => {
  it('shows the next seven days starting today', () => {
    renderWeek()
    const days = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(days).toHaveLength(7)
    expect(days[0]).toHaveTextContent(/^Mon10/)
    expect(days[6]).toHaveTextContent(/^Sun16/)
  })

  it('puts each event on its day as a chip, and says when a day is free', () => {
    renderWeek()
    const days = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(within(days[2] as HTMLElement).getByRole('button')).toHaveTextContent(
      '7pm–9pm · dinner date',
    )
    expect(days[5]).toHaveTextContent('Nothing on')
  })

  it('marks a repeat with ↻', () => {
    renderWeek()
    expect(screen.getByRole('button', { name: /gym ↻$/ })).toBeInTheDocument()
  })

  it('opens the event sheet from a chip', async () => {
    const user = userEvent.setup()
    renderWeek()
    await user.click(screen.getByRole('button', { name: /dinner date/ }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Burnt Ends')
  })

  it('opens an all-day repeat on the day of the chip, not the first day of the series', async () => {
    const user = userEvent.setup()
    const data = createCalendarMocks(now)
    const birthday = data.events.find((event) => event.id === 'mock-birthday')
    if (!birthday) throw new Error('The sample calendar has no birthday')
    const start = new Date(2026, 6, 15)
    renderWeek({
      ...data,
      events: [{ ...birthday, recurrence: 'weekly', startsAt: start, endsAt: start }],
    })
    await user.click(screen.getByRole('button', { name: /mum's birthday/ }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('Wednesday, Aug 12, all day')
  })

  it('shows a night still running the next morning, and one that ends at 2am only on its own day', () => {
    const data = createCalendarMocks(now)
    const dinner = data.events.find((event) => event.id === 'mock-dinner')
    if (!dinner) throw new Error('The sample calendar has no dinner')
    const night = (id: string, hour: number) => ({
      ...dinner,
      id,
      title: id,
      startsAt: new Date(2026, 7, 12, 22),
      endsAt: new Date(2026, 7, 13, hour),
    })
    renderWeek({ ...data, events: [night('stayover', 10), night('party', 2)] })
    const days = within(screen.getByRole('list')).getAllByRole('listitem')
    expect(days[2]).toHaveTextContent('10pm–10am · stayover')
    expect(days[2]).toHaveTextContent('10pm–2am · party')
    expect(within(days[3] as HTMLElement).getByRole('button')).toHaveTextContent(
      'until 10am · stayover',
    )
  })

  it('shows seven free days on an empty calendar', () => {
    renderWeek(createEmptyCalendar())
    expect(screen.getAllByText('Nothing on')).toHaveLength(7)
  })

  it('moves a week at a time, and back to today', async () => {
    const user = userEvent.setup()
    renderWeek()
    expect(screen.getByRole('heading', { name: 'Aug 10 – 16' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Today' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    expect(screen.getByRole('heading', { name: 'Aug 17 – 23' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    // Two months are both named.
    expect(screen.getByRole('heading', { name: 'Aug 31 – Sep 6' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(screen.getByRole('heading', { name: 'Aug 10 – 16' })).toBeInTheDocument()
  })
})
