import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createCalendarMocks } from '../calendar-mock.constants'
import { CalendarTestStore } from '../calendar-test-store.component'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { CalendarQuickAdd } from './calendar-quick-add.component'

vi.mock('@/lib/ui/toast', () => ({ toast: vi.fn() }))

// Monday 10 August 2026, noon.
const now = new Date(2026, 7, 10, 12)

const LastAdded = () => {
  const { data } = useCalendarStore()
  const added = data.events.find((event) => !event.id.startsWith('mock-'))
  return <output aria-label="added">{added ? `${added.title}|${added.badgeId}` : ''}</output>
}

const renderQuickAdd = () =>
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarQuickAdd />
      <LastAdded />
    </CalendarTestStore>,
  )

describe('CalendarQuickAdd', () => {
  it('keeps Add off until there is something to add', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    const box = screen.getByLabelText('Add or cancel an event')
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()

    await user.type(box, 'dinner')
    expect(screen.getByText(/No time found yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
  })

  it('previews what it understood before adding', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'dinner wednesday 7pm')
    expect(screen.getByText(/^dinner · Wed 7pm · deon$/)).toBeInTheDocument()
  })

  it('starts on this person’s badge and adds to the one picked', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    expect(screen.getByRole('radio', { name: 'add to deon' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: 'add to us' }))
    await user.type(screen.getByLabelText('Add or cancel an event'), 'lunch wednesday 1pm{Enter}')

    expect(screen.getByLabelText('added')).toHaveTextContent('lunch|badge-us')
    expect(screen.getByLabelText('Add or cancel an event')).toHaveValue('')
  })

  it('turns into a Remove button for "cancel …" and says what will go', async () => {
    const user = userEvent.setup()
    renderQuickAdd()
    await user.type(screen.getByLabelText('Add or cancel an event'), 'cancel dentist')
    expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled()
    expect(screen.getByText(/^Will remove: dentist/)).toBeInTheDocument()
  })
})
