import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MoneyPageHeader } from './money-page-header.component'

it('names the page and leads back to the one before', () => {
  render(<MoneyPageHeader title="Splits" back={{ href: '/money/settings', label: 'Settings' }} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Splits' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Settings' })).toHaveAttribute(
    'href',
    '/money/settings',
  )
})

it('goes back a step on the same page', () => {
  const onPress = vi.fn()
  render(<MoneyPageHeader title="Who had what" back={{ label: 'the items', onPress }} />)
  screen.getByRole('button', { name: 'Back to the items' }).click()
  expect(onPress).toHaveBeenCalledOnce()
})
