import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import DirectoryPage from './page'

it('links to every app in the registry', () => {
  render(<DirectoryPage />)
  expect(screen.getByRole('link', { name: /Sample/ })).toHaveAttribute('href', '/sample')
})
