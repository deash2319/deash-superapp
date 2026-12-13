import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { FitnessHomeScreen } from './fitness-home.screen'

it('shows the app name', () => {
  render(<FitnessHomeScreen />)
  expect(screen.getByRole('heading', { name: 'Gym' })).toBeInTheDocument()
})
