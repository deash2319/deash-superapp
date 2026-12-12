import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerHomeScreen } from './aligner-home.screen'

it('shows the app name', () => {
  render(<AlignerHomeScreen />)
  expect(screen.getByRole('heading', { name: 'Aligner Tracker' })).toBeInTheDocument()
})
