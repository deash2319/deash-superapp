import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarDaysSetting } from './calendar-days-setting.component'

const now = new Date(2026, 7, 10, 12)

it('marks free evenings only for who ticks it, and says how far the holidays go', async () => {
  const user = userEvent.setup()
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarDaysSetting />
    </CalendarTestStore>,
  )
  const box = screen.getByRole('checkbox', { name: /^Show free evenings/ })
  expect(box).not.toBeChecked()
  await user.click(box)
  expect(box).toBeChecked()
  expect(screen.getByText('Public holidays: until Dec 2027')).toBeInTheDocument()
})
