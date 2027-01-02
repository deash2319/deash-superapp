import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MoneyPageHeader } from './money-page-header.component'

it('names the page and leads back to the one before', () => {
  render(<MoneyPageHeader title="Splits" back={{ href: '/money/settings', label: 'Settings' }} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Splits' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Settings' })).toHaveAttribute(
    'href',
    '/money/settings',
  )
})
