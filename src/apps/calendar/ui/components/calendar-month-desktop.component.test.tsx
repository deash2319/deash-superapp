import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarMonthScreen } from '../screens/calendar-month.screen'

const now = new Date(2026, 7, 10, 12)

beforeEach(() => void stubDesktopWindow())
afterEach(() => vi.unstubAllGlobals())

const renderMonth = (day?: string, data = createCalendarMocks(now)) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarMonthScreen day={day} />
    </CalendarTestStore>,
  )

/** A laptop too narrow for a right column. */
const stubNarrowLaptop = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 1024px)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))

describe('CalendarMonthDesktop', () => {
  it('puts the arrows before the month, so a longer name never moves them', () => {
    renderMonth()
    const title = screen.getByRole('heading', { name: 'August 2026' })
    for (const name of ['Previous month', 'Next month', 'This month']) {
      const button = screen.getByRole('button', { name })
      expect(button.compareDocumentPosition(title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    }
  })

  it('writes the names in the cells and shows today on the right', () => {
    renderMonth()
    expect(screen.getByRole('heading', { name: 'August 2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'dinner date, 7pm–9pm, us' })).toHaveTextContent(
      'dinner date',
    )
    const today = within(screen.getByRole('region', { name: 'Today' }))
    expect(today.getByRole('button', { name: 'gym, 7am–8am, for ash' })).toBeInTheDocument()
    expect(today.getByText('Aug 10')).toBeInTheDocument()
  })

  it('draws an event of several days as one bar in each week it crosses', () => {
    renderMonth()
    // 30 August to 4 September: a Sunday, then the week after.
    const bars = screen.getAllByRole('button', { name: 'beach holiday, Aug 30 to Sep 4, us' })
    expect(bars).toHaveLength(2)
    expect(bars[0]).toHaveStyle({ gridColumn: '7 / 8' })
    expect(bars[1]).toHaveStyle({ gridColumn: '1 / 6' })
  })

  it('shows a picked day on the right', async () => {
    const user = userEvent.setup()
    renderMonth()
    await user.click(screen.getByRole('button', { name: 'Wednesday, Aug 12, 1 on' }))
    const day = within(screen.getByRole('region', { name: 'Wednesday, Aug 12' }))
    expect(day.getByRole('button', { name: /^dinner date/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thursday, Aug 13' }))
    expect(screen.getByRole('region', { name: 'Thursday, Aug 13' })).toHaveTextContent(
      'Nothing yet',
    )
  })

  it('says how many more there are when a day is full, and lists them on the right', async () => {
    const user = userEvent.setup()
    const data = createCalendarMocks(now)
    const [dinner] = data.events
    if (!dinner) throw new Error('The sample calendar is empty')
    const events = [8, 10, 12, 15, 19].map((hour) => ({
      ...dinner,
      id: `at-${hour}`,
      title: `at ${hour}`,
      startsAt: new Date(2026, 7, 20, hour),
      endsAt: null,
    }))
    renderMonth(undefined, { ...data, events })
    expect(screen.queryByRole('button', { name: /^at 19,/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '2 more on Thursday, Aug 20' }))
    const day = within(screen.getByRole('region', { name: 'Thursday, Aug 20' }))
    expect(day.getAllByRole('listitem')).toHaveLength(5)
  })

  it('moves between months and back to this one', async () => {
    const user = userEvent.setup()
    renderMonth('2026-09-03')
    expect(screen.getByRole('heading', { name: 'September 2026' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByRole('heading', { name: 'October 2026' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'This month' }))
    expect(screen.getByRole('heading', { name: 'August 2026' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Today' })).toBeInTheDocument()
  })

  it('lays the day over the month where there is no room beside it', async () => {
    stubNarrowLaptop()
    const user = userEvent.setup()
    renderMonth()
    expect(screen.queryByRole('region', { name: 'Today' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Wednesday, Aug 12, 1 on' }))
    const day = within(screen.getByRole('region', { name: 'Wednesday, Aug 12' }))
    await user.click(day.getByRole('button', { name: /^dinner date/ }))
    // Escape puts away the event first, then the day under it.
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'dinner date' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Wednesday, Aug 12' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'Wednesday, Aug 12' })).not.toBeInTheDocument()
  })
})
