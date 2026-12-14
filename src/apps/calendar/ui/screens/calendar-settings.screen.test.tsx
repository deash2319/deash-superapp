import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CalendarSettingsScreen } from './calendar-settings.screen'

it('offers feedback about each calendar view from Settings', () => {
  render(<CalendarSettingsScreen />)
  fireEvent.click(screen.getByRole('button', { name: 'Write a note' }))
  const about = screen.getByRole('combobox', { name: 'About' })
  expect([...about.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
    'Whole app',
    'Agenda',
    'Week',
    'Month',
  ])
})

it('offers the daily summaries on this phone from Settings', () => {
  render(<CalendarSettingsScreen />)
  expect(screen.getByText(/today's plans on this phone at 7:30 AM/)).toBeInTheDocument()
})
