import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarFilter, useShownCalendar } from '../hooks/use-calendar-filter.hook'
import {
  CalendarBadgeFilter,
  CalendarFilterLine,
  CalendarFilterProvider,
} from './calendar-filter.component'

const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)

/** Which badges the screens show events of, and a way to add to one that is hidden. */
const Shown = () => {
  const { events } = useShownCalendar()
  const { show } = useCalendarFilter()
  return (
    <>
      <output aria-label="shown">
        {[...new Set(events.map((event) => event.badgeId))].sort().join(' ')}
      </output>
      <button type="button" onClick={() => show('badge-ash')}>
        added for ash
      </button>
    </>
  )
}

const badge = (name: string) => screen.getByRole('button', { name })
const shown = () => screen.getByLabelText('shown').textContent

beforeEach(() => {
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarFilterProvider>
        <CalendarBadgeFilter />
        <CalendarFilterLine />
        <Shown />
      </CalendarFilterProvider>
    </CalendarTestStore>,
  )
})

describe('the badge filter', () => {
  it('starts with everyone on and says nothing about it', () => {
    for (const name of ['ash', 'deon', 'us']) {
      expect(badge(name)).toHaveAttribute('aria-pressed', 'true')
    }
    expect(shown()).toBe('badge-ash badge-deon badge-us')
    expect(screen.queryByRole('button', { name: 'Show all' })).not.toBeInTheDocument()
  })

  it('hides a badge and says who is left, until Show all', async () => {
    const user = userEvent.setup()
    await user.click(badge('deon'))
    expect(badge('deon')).toHaveAttribute('aria-pressed', 'false')
    expect(shown()).toBe('badge-ash badge-us')
    expect(screen.getByText(/^Showing ash and us/)).toBeInTheDocument()
    await user.click(badge('Show all'))
    expect(shown()).toBe('badge-ash badge-deon badge-us')
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument()
  })

  it('brings a badge back on a second tap', async () => {
    const user = userEvent.setup()
    await user.click(badge('us'))
    await user.click(badge('us'))
    expect(shown()).toBe('badge-ash badge-deon badge-us')
  })

  it('shows all again once the last one is turned off', async () => {
    const user = userEvent.setup()
    for (const name of ['ash', 'deon', 'us']) await user.click(badge(name))
    expect(shown()).toBe('badge-ash badge-deon badge-us')
  })

  it('turns a hidden badge on when something is added for it', async () => {
    const user = userEvent.setup()
    await user.click(badge('ash'))
    await user.click(badge('added for ash'))
    expect(badge('ash')).toHaveAttribute('aria-pressed', 'true')
  })
})
