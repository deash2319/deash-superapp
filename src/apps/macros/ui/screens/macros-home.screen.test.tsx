import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MacrosHomeScreen } from './macros-home.screen'

it('shows the app name', () => {
  render(<MacrosHomeScreen />)
  expect(screen.getByRole('heading', { name: 'Macros' })).toBeInTheDocument()
})
