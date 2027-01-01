import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { createCalendarMocks, createEmptyCalendar } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarWeekScreen } from '../screens/calendar-week.screen'

vi.mock('next/navigation', () => import('../../../../../test/next-navigation'))

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)
const data = createCalendarMocks(now)

beforeEach(() => {
  stubDesktopWindow()
  window.history.replaceState(null, '', '/calendar/week')
})
afterEach(() => vi.unstubAllGlobals())

const renderWeek = (shown = data) =>
  render(
    <CalendarTestStore data={shown} now={now}>
      <CalendarWeekScreen />
    </CalendarTestStore>,
  )

const like = (id: string, change: Partial<CalendarEvent>): CalendarEvent => {
  const [first] = data.events
  if (!first) throw new Error('The sample calendar is empty')
  const plain = { recurrence: null, recursUntil: null, isAllDay: false, dayPeriod: null }
  return { ...first, ...plain, id, title: id, endsAt: null, ...change }
}
const at = (day: number, hour: number, minutes = 0) => new Date(2026, 7, day, hour, minutes)

const column = (day: string) => {
  const found = document.querySelector<HTMLElement>(`[data-day="${day}"]`)
  if (!found) throw new Error(`No column for ${day}`)
  return found
}

/** Clicks the empty space of a day; the top of a column is midnight, and an hour is 44 px. */
const pressAt = (day: string, hour: number) => {
  const pointer = { button: 0, pointerId: 1, pointerType: 'mouse', clientY: hour * 44 }
  fireEvent.pointerDown(column(day), pointer)
  fireEvent.pointerUp(column(day), pointer)
}

describe('CalendarWeekDesktop', () => {
  it('puts the arrows before the dates, so a longer range never moves them', () => {
    renderWeek()
    const title = screen.getByRole('heading', { name: 'Aug 10 – 16' })
    for (const name of ['Previous week', 'Next week', 'This week']) {
      const button = screen.getByRole('button', { name })
      expect(button.compareDocumentPosition(title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    }
  })

  it('puts events in the column of their day, as far down and as tall as their time', () => {
    renderWeek({ ...data, events: [like('dinner', { startsAt: at(12, 19), endsAt: at(12, 21) })] })
    const dinner = within(column('2026-08-12')).getByRole('button', { name: /^dinner, 7pm–9pm/ })
    expect(dinner).toHaveStyle({ top: `${19 * 44 + 1}px`, height: '86px' })
  })

  it('says only the start of an event with no end', () => {
    renderWeek({ ...data, events: [like('dentist', { startsAt: at(12, 10) })] })
    expect(screen.getByRole('button', { name: /^dentist, 10am, for/ })).toHaveStyle({
      height: '42px',
    })
  })

  it('keeps what has no hour in a row of its own', () => {
    renderWeek({
      ...data,
      events: [
        like('trip', { isAllDay: true, startsAt: at(11, 0), endsAt: at(13, 0) }),
        like('call', { dayPeriod: 'pm', startsAt: at(12, 0) }),
      ],
    })
    expect(within(column('2026-08-12')).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^trip, Aug 11 to Aug 13/ })).toHaveStyle({
      gridColumn: '2 / 5',
    })
    expect(screen.getByRole('button', { name: /^call, pm, .*on Wednesday, Aug 12/ })).toBeVisible()
  })

  it('counts the third event at the same time, and lists the day on the right', async () => {
    const user = userEvent.setup()
    const events = ['a', 'b', 'c'].map((id) =>
      like(id, { startsAt: at(12, 10), endsAt: at(12, 12) }),
    )
    renderWeek({ ...data, events })
    await user.click(screen.getByRole('button', { name: '1 more at 10am on Wednesday, Aug 12' }))
    const day = within(screen.getByRole('region', { name: 'Wednesday, Aug 12' }))
    expect(day.getAllByRole('listitem')).toHaveLength(3)
    await user.click(day.getByRole('button', { name: 'Close' }))
    expect(screen.getByRole('region', { name: 'Coming up' })).toBeInTheDocument()
  })

  it('lists what comes after the week', () => {
    renderWeek({
      ...data,
      events: [
        like('sunday lunch', { startsAt: at(16, 12) }),
        like('swim', { startsAt: at(17, 9) }),
        like('much later', { startsAt: new Date(2026, 10, 1, 9) }),
      ],
    })
    const coming = within(screen.getByRole('region', { name: 'Coming up' }))
    expect(coming.getAllByRole('button')).toHaveLength(1)
    expect(
      within(coming.getByRole('region', { name: 'Monday, Aug 17' })).getByRole('button'),
    ).toHaveTextContent('swim')
  })

  it('goes to other weeks, starting on Monday, and marks the time only in this one', async () => {
    const user = userEvent.setup()
    renderWeek()
    expect(document.querySelector('[data-now]')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(screen.getByRole('heading', { name: 'Aug 3 – 9' })).toBeInTheDocument()
    expect(document.querySelector('[data-now]')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'This week' }))
    expect(screen.getByRole('heading', { name: 'Aug 10 – 16' })).toBeInTheDocument()
  })

  it('opens the hours at 9am, or an hour before the first event of the week', () => {
    const scrolled = () => screen.getByRole('group', { name: /^Hours/ }).scrollTop
    const { unmount } = renderWeek(createEmptyCalendar())
    expect(scrolled()).toBe(9 * 44 - 10)
    unmount()
    renderWeek({ ...data, events: [like('run', { startsAt: at(13, 7) })] })
    expect(scrolled()).toBe(6 * 44 - 10)
  })
})

describe('adding from the week', () => {
  it('opens a form on the spot that was clicked, and saves nothing until Save', async () => {
    const user = userEvent.setup()
    renderWeek(createEmptyCalendar())
    pressAt('2026-08-13', 14.6)
    const form = within(screen.getByRole('region', { name: 'New event' }))
    expect(form.getByLabelText('Title')).toHaveFocus()
    expect(form.getByLabelText('Day')).toHaveValue('2026-08-13')
    expect(form.getByLabelText('Starts at')).toHaveValue('14:30')
    expect(form.getByLabelText('Ends at')).toHaveValue('15:30')
    expect(form.getByRole('option', { selected: true, name: 'deon' })).toBeInTheDocument()
    // Where it would go shows, but it is no event yet.
    expect(document.querySelector('[data-slot-outline]')).toHaveTextContent(
      'New event2:30pm–3:30pm',
    )
    expect(within(column('2026-08-13')).queryByRole('button')).not.toBeInTheDocument()

    await user.type(form.getByLabelText('Title'), 'picnic')
    await user.click(form.getByRole('button', { name: 'Save' }))
    expect(
      await within(column('2026-08-13')).findByRole('button', { name: /^picnic, 2:30pm–3:30pm/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'New event' })).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot-outline]')).not.toBeInTheDocument()
  })

  it('moves the form to another spot with what was typed', async () => {
    const user = userEvent.setup()
    renderWeek()
    pressAt('2026-08-13', 14)
    await user.type(screen.getByLabelText('Title'), 'picnic')
    pressAt('2026-08-15', 17)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('picnic')
    expect(screen.getByLabelText('Starts at')).toHaveValue('17:00')
  })

  it('asks before Escape drops what was typed', async () => {
    const user = userEvent.setup()
    renderWeek()
    pressAt('2026-08-13', 14)
    await user.type(screen.getByLabelText('Title'), 'picnic')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'You have unsaved changes to your new event.',
    )
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.queryByRole('region', { name: 'New event' })).not.toBeInTheDocument()
  })

  it('adds on a day with the keyboard, from its heading', async () => {
    const user = userEvent.setup()
    renderWeek()
    screen.getByRole('button', { name: /^Thursday, Aug 13/ }).focus()
    await user.keyboard('{Enter}')
    await user.click(screen.getByRole('button', { name: 'Add on this day' }))
    expect(screen.getByLabelText('Day')).toHaveValue('2026-08-13')
    expect(screen.getByLabelText('Starts at')).toHaveValue('09:00')
  })
})
