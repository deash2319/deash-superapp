import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import DirectoryPage from './page'

it('shows the app name', () => {
  render(<DirectoryPage />)
  expect(screen.getByRole('heading', { name: 'Deash Superapp' })).toBeInTheDocument()
})
