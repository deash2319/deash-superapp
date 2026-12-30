import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CalendarAddOnDay } from './calendar-add-on-day.component'

it('starts a new event on its day', async () => {
  const user = userEvent.setup()
  const onAdd = vi.fn()
  const day = new Date(2026, 7, 13)
  render(<CalendarAddOnDay day={day} now={new Date(2026, 7, 10, 12)} onAdd={onAdd} />)
  const button = screen.getByRole('button', { name: 'Add on this day' })
  await user.click(button)
  expect(onAdd).toHaveBeenCalledExactlyOnceWith(
    { startsAt: new Date(2026, 7, 13, 9), endsAt: new Date(2026, 7, 13, 10) },
    button,
  )
})
