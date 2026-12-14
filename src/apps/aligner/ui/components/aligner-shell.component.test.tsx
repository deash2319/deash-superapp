import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createMockAlignerContainer } from '../../server/aligner.container'
import { AlignerShell } from './aligner-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/aligner/photos' }))

// The shell reads saved data through the server actions; here they answer with the sample.
const actions = vi.hoisted(() => ({ getOverview: vi.fn() }))
vi.mock('../../server/aligner.actions', () => actions)
actions.getOverview.mockImplementation(() =>
  createMockAlignerContainer('sample', new Date()).getOverview(),
)

it('shows the screen inside the app once the saved treatment has loaded', async () => {
  render(
    <AlignerShell>
      <p>Screen content</p>
    </AlignerShell>,
  )
  expect(await screen.findByText('Screen content')).toBeInTheDocument()
  expect(actions.getOverview).toHaveBeenCalled()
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
