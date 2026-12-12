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
