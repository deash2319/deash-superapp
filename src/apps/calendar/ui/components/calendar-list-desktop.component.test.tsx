import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { createCalendarMocks, createEmptyCalendar } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarListScreen } from '../screens/calendar-list.screen'

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)
const scrollTo = vi.fn()

beforeEach(() => {
  stubDesktopWindow()
  Element.prototype.scrollIntoView = scrollTo
  scrollTo.mockClear()
})
afterEach(() => vi.unstubAllGlobals())

const renderList = (data = createCalendarMocks(now)) =>
  render(
    <CalendarTestStore data={data} now={now}>
      <CalendarListScreen />
    </CalendarTestStore>,
  )

const small = () => within(screen.getByRole('region', { name: 'Jump to a day' }))

describe('CalendarListDesktop', () => {
  it('heads the months and gives each event one row with its time, place and who', () => {
    renderList()
    const august = within(screen.getByRole('region', { name: 'August 2026' }))
    const dinner = august.getByRole('button', {
      name: 'dinner date, 7pm–9pm, at Burnt Ends, for us',
    })
    expect(dinner).toHaveTextContent('7pm–9pm')
    expect(dinner).toHaveTextContent('Burnt Ends')
    // Six days away, and one row that says when it ends.
    expect(screen.getAllByRole('button', { name: /^beach holiday,/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: /^beach holiday,/ })).toHaveTextContent('until Sep 4')
  })

  it('opens an event in the panel, and gives the focus back to its row on Escape', async () => {
    const user = userEvent.setup()
    renderList()
    const row = screen.getByRole('button', { name: /^dinner date,/ })
    await user.click(row)
    const panel = screen.getByRole('region', { name: 'dinner date' })
    expect(within(panel).getByText('Wednesday, Aug 12, 7pm–9pm')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'dinner date' })).not.toBeInTheDocument()
    expect(row).toHaveFocus()
  })

  it('asks before another event takes the place of a form with something typed', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(screen.getByRole('button', { name: /^dinner date,/ }))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText('Title'), '!')
    await user.click(screen.getByRole('button', { name: /^dentist,/ }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'You have unsaved changes to dinner date.',
    )
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(screen.getByLabelText('Title')).toHaveValue('dinner date!')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('region', { name: 'dinner date!' })).toBeInTheDocument()
  })

  it('jumps to a day of the small month, and says so when it has nothing on', async () => {
    const user = userEvent.setup()
    renderList()
    await user.click(small().getByRole('button', { name: 'Wednesday, Aug 12, 1 on' }))
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Wednesday, Aug 12' }))
    expect(scrollTo).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Thursday, Aug 13' }))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Nothing on Thu, Aug 13. Next is Fri, Aug 14.',
    )
  })

  it('reaches further when a later month is picked, as far as there is anything', async () => {
    const user = userEvent.setup()
    renderList()
    for (let month = 0; month < 5; month += 1) {
      await user.click(screen.getByRole('button', { name: 'Next month' }))
    }
    expect(screen.queryByRole('region', { name: 'Monday, Jan 11' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Monday, Jan 11, 1 on' }))
    expect(screen.getByRole('region', { name: 'Monday, Jan 11' })).toHaveTextContent('gym')
  })

  it('says so when the calendar is empty', () => {
    renderList(createEmptyCalendar())
    expect(screen.getByText(/Nothing on the calendar yet. Type something above/)).toBeVisible()
  })
})
