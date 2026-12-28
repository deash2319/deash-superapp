import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { HubWidgetProvider } from '@/lib/hub-widgets/hub-widget.provider'
import type { WidgetOptions } from '@/lib/hub-widgets/hub-widget.entity'
import type { CountdownChoice } from '../../domain/calendar-upcoming.entity'
import { CalendarCountdown } from './calendar-countdown.component'
import { CalendarCountdownPicker } from './calendar-countdown-picker.component'

const choice = (id: string, days: number): CountdownChoice => ({
  id,
  title: `Event ${id}`,
  day: '2027-01-06',
  days,
})
const setup = (options: WidgetOptions, children: ReactNode) => {
  const state = { options, setOptions: vi.fn(), openSettings: vi.fn() }
  render(<HubWidgetProvider value={state}>{children}</HubWidgetProvider>)
  return state
}

describe('CalendarCountdown', () => {
  it('counts to the event picked, and opens its day', () => {
    setup({ eventId: 'b' }, <CalendarCountdown choices={[choice('a', 3), choice('b', 9)]} />)
    const link = screen.getByRole('link', { name: /9 days.*to Event b, Wed 6 Jan/ })
    expect(link).toHaveAttribute('href', '/calendar/month?day=2027-01-06')
  })

  it('has its own words for tomorrow and today', () => {
    setup({ eventId: 'a' }, <CalendarCountdown choices={[choice('a', 1)]} />)
    expect(screen.getByText('1 day')).toBeInTheDocument()
    setup({ eventId: 'b' }, <CalendarCountdown choices={[choice('b', 0)]} />)
    expect(screen.getByText('Today')).toBeInTheDocument()
  })

  it('asks for another when the event is over or was removed', async () => {
    const state = setup({ eventId: 'gone' }, <CalendarCountdown choices={[choice('a', 3)]} />)
    expect(screen.getByText(/over or was removed/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pick an event' }))
    expect(state.openSettings).toHaveBeenCalled()
  })
})

describe('CalendarCountdownPicker', () => {
  it('keeps the event tapped', async () => {
    const state = setup({}, <CalendarCountdownPicker choices={[choice('a', 3), choice('b', 9)]} />)
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Event b/ }))
    expect(state.setOptions).toHaveBeenCalledWith({ eventId: 'b' })
  })

  it('can be searched when there are many', async () => {
    const many = Array.from({ length: 12 }, (_, index) => choice(`n${index}`, index))
    setup({ eventId: 'n3' }, <CalendarCountdownPicker choices={many} />)
    expect(screen.getByRole('button', { name: /Event n3/, pressed: true })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search events' }), 'N11')
    expect(screen.getAllByRole('button')).toHaveLength(1)
    await userEvent.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('No event matches that.')).toBeInTheDocument()
  })

  it('says what to do with nothing to count down to', () => {
    setup({}, <CalendarCountdownPicker choices={[]} />)
    expect(screen.getByText(/Add the event in Calendar/)).toBeInTheDocument()
  })
})
