import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CalendarHomeScreen } from './calendar-home.screen'

it('shows the app name', () => {
  render(<CalendarHomeScreen />)
  expect(screen.getByRole('heading', { name: 'deashcal' })).toBeInTheDocument()
})
