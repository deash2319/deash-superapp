import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AlignerShell } from './aligner-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/aligner/photos' }))

it('shows the screen inside the app once the sample treatment has loaded', async () => {
  render(
    <AlignerShell>
      <p>Screen content</p>
    </AlignerShell>,
  )
  expect(await screen.findByText('Screen content')).toBeInTheDocument()
})

it('has a tab for each part of the app, marking the one open', async () => {
  render(
    <AlignerShell>
      <p>Screen content</p>
    </AlignerShell>,
  )
  const nav = await screen.findByRole('navigation', { name: 'Aligner Tracker' })
  expect(nav).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Photos' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Today' })).not.toHaveAttribute('aria-current')
  expect(screen.getByRole('link', { name: 'Progress' })).toHaveAttribute(
    'href',
    '/aligner/progress',
  )
})
