import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createMockPinsContainer } from '../../server/pins.container'
import { PinsShell } from './pins-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/pins/new' }))
vi.mock('@/lib/feedback/feedback-screen-tracker', () => ({ FeedbackScreenTracker: () => null }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn(() => null) }))

it('has a bar of words, with how many are waiting', async () => {
  render(
    <PinsShell>
      <p>Screen</p>
    </PinsShell>,
  )
  const link = await screen.findByRole('link', { name: 'New, 2 waiting' })
  expect(link).toHaveAttribute('aria-current', 'page')
  expect(screen.getByText('Screen')).toBeVisible()
})

it('leaves the count out when nothing waits', async () => {
  const env = await import('@/lib/supabase/env')
  vi.mocked(env.supabaseEnv).mockReturnValue({ url: 'u', key: 'k' })
  const initial = await createMockPinsContainer('empty', new Date()).getOverview()
  render(<PinsShell initial={initial}>Screen</PinsShell>)
  expect(await screen.findByRole('link', { name: 'New' })).toHaveTextContent(/^New$/)
})
