import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import type { CalendarEvent } from '../../domain/calendar-event.entity'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarListScreen } from '../screens/calendar-list.screen'
import { CalendarMonthScreen } from '../screens/calendar-month.screen'
import { CalendarWeekScreen } from '../screens/calendar-week.screen'
import { CalendarDayNotes } from './calendar-day-notes.component'

vi.mock('next/navigation', () => import('../../../../../test/next-navigation'))

// Thursday 31 December 2026, noon: the next day is a public holiday.
const now = new Date(2026, 11, 31, 12)
const data = createCalendarMocks(now)

const like = (id: string, change: Partial<CalendarEvent>): CalendarEvent => {
  const [first] = data.events
  if (!first) throw new Error('The sample calendar is empty')
  const plain = { recurrence: null, recursUntil: null, isAllDay: false, dayPeriod: null }
  return { ...first, ...plain, id, title: id, endsAt: null, ...change }
}
// Friday evening has something on; Saturday's is free.
const events = [
  like('concert', { startsAt: new Date(2027, 0, 1, 20) }),
  like('brunch', { startsAt: new Date(2027, 0, 2, 11), endsAt: new Date(2027, 0, 2, 13) }),
]

const show = (screenToShow: ReactElement, showsFreeEvenings = true) =>
  render(
    <CalendarTestStore
      data={{ ...data, events, viewSettings: { laptopLayout: 'wide', showsFreeEvenings } }}
      now={now}
    >
      {screenToShow}
    </CalendarTestStore>,
  )

beforeEach(() => window.history.replaceState(null, '', '/calendar/week'))
afterEach(() => vi.unstubAllGlobals())

it('says nothing on an ordinary day', () => {
  const { container } = render(<CalendarDayNotes day={now} />)
  expect(container).toBeEmptyDOMElement()
})

describe('on a laptop', () => {
  beforeEach(() => void stubDesktopWindow())

  it('Week: heads a holiday and a free evening in words, from today on', () => {
    show(<CalendarWeekScreen />)
    expect(
      screen.getByRole('button', { name: 'Tomorrow, 1 on, New Year’s Day' }),
    ).toHaveTextContent('New Year’s Day')
    expect(
      screen.getByRole('button', { name: 'Saturday, Jan 2, 1 on, evening free for both' }),
    ).toHaveTextContent('both free')
    expect(screen.getByRole('button', { name: 'Wednesday, Dec 30' })).not.toHaveTextContent('free')
  })

  it('Month: a moon in the cell and words on the right', async () => {
    const user = userEvent.setup()
    show(<CalendarMonthScreen day="2027-01-02" />)
    expect(
      screen.getByRole('button', { name: 'Tomorrow, 1 on, New Year’s Day' }),
    ).toHaveTextContent('New Year’s Day')
    const free = screen.getByRole('button', { name: /^Saturday, Jan 2, 1 on, evening free/ })
    expect(free.querySelector('[data-free-evening]')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Saturday, Jan 2' })).toHaveTextContent('both free')
    await user.click(screen.getByRole('button', { name: /^Tomorrow/ }))
    const holiday = screen.getByRole('region', { name: 'Tomorrow' })
    expect(holiday).toHaveTextContent('New Year’s Day')
    expect(holiday).not.toHaveTextContent('both free')
  })

  it('marks no evening for who has not asked for it', () => {
    show(<CalendarWeekScreen />, false)
    expect(screen.queryByText('both free')).not.toBeInTheDocument()
  })

  it('List: names the holiday beside the day', () => {
    show(<CalendarListScreen />)
    expect(screen.getByRole('region', { name: 'Tomorrow' })).toHaveTextContent('New Year’s Day')
  })
})

describe('on the phone', () => {
  it('Week, Month and List say the same', () => {
    const week = show(<CalendarWeekScreen />)
    const days = within(week.container).getAllByRole('listitem')
    expect(days[1]).toHaveTextContent('New Year’s Day')
    expect(days[1]).not.toHaveTextContent('both free')
    expect(days[2]).toHaveTextContent('both free')
    week.unmount()

    const month = show(<CalendarMonthScreen day="2027-01-02" />)
    expect(screen.getByRole('region', { name: 'Saturday, Jan 2' })).toHaveTextContent('both free')
    expect(screen.getByRole('button', { name: 'Tomorrow, 1 on, New Year’s Day' })).toBeVisible()
    month.unmount()

    show(<CalendarListScreen />)
    expect(screen.getByRole('region', { name: 'Tomorrow' })).toHaveTextContent('New Year’s Day')
  })
})
