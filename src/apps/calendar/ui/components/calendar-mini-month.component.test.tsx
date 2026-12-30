import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarMiniMonth } from './calendar-mini-month.component'

const now = new Date(2026, 7, 10, 12)
const { events, badges } = createCalendarMocks(now)

it('jumps to a day from today on, and moves between months', async () => {
  const user = userEvent.setup()
  const onPick = vi.fn()
  render(<CalendarMiniMonth events={events} badges={badges} now={now} onPick={onPick} />)
  expect(screen.getByRole('heading', { name: 'August 2026' })).toBeInTheDocument()

  // The list starts today, so an earlier day has nowhere to go.
  expect(screen.getByRole('button', { name: /^Sunday, Aug 9/ })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Wednesday, Aug 12, 1 on' }))
  expect(onPick).toHaveBeenLastCalledWith(new Date(2026, 7, 12))

  await user.click(screen.getByRole('button', { name: 'Next month' }))
  expect(screen.getByRole('heading', { name: 'September 2026' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /^Tuesday, Sep 15/ }))
  expect(onPick).toHaveBeenLastCalledWith(new Date(2026, 8, 15))
})
