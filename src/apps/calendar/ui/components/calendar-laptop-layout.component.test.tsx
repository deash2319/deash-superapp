import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarLaptopLayout } from './calendar-laptop-layout.component'

const now = new Date(2026, 7, 10, 12)

it('starts on Wide, and keeps the phone view once it is picked', async () => {
  const user = userEvent.setup()
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarLaptopLayout />
    </CalendarTestStore>,
  )
  expect(screen.getByRole('radio', { name: /^Wide/ })).toBeChecked()
  await user.click(screen.getByRole('radio', { name: /^Phone view/ }))
  expect(screen.getByRole('radio', { name: /^Phone view/ })).toBeChecked()
  expect(screen.getByRole('radio', { name: /^Wide/ })).not.toBeChecked()
})
