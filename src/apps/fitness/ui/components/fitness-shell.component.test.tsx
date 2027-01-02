import { render, screen, within, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FitnessShell } from './fitness-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/fitness/plan' }))
vi.mock('../../server/fitness.client', async () => {
  const { createMockFitnessContainer } = await import('../../server/fitness.container')
  return { liveFitness: createMockFitnessContainer('empty', new Date(2026, 11, 14, 9, 0)) }
})

describe('FitnessShell', () => {
  it('shows the screen inside the store, with the tab bar', async () => {
    render(
      <FitnessShell>
        <p>Screen</p>
      </FitnessShell>,
    )
    expect(await screen.findByText('Screen')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('Screen')
  })

  it('lists the five tabs and marks the one on screen', async () => {
    render(
      <FitnessShell>
        <p>Screen</p>
      </FitnessShell>,
    )
    await screen.findByText('Screen')
    const links = within(screen.getByRole('navigation', { name: 'Gym' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Today',
      'History',
      'Plan',
      'Friends',
      'Me',
    ])
    expect(links[2]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).not.toHaveAttribute('aria-current')
  })

  it('shows the training the server read straight away, with no loading state', async () => {
    const { liveFitness } = await import('../../server/fitness.client')
    const getOverview = vi.spyOn(liveFitness, 'getOverview')
    const initial = await liveFitness.getOverview()
    getOverview.mockClear()
    render(
      <FitnessShell initial={initial}>
        <p>Screen</p>
      </FitnessShell>,
    )
    expect(screen.getByText('Screen')).toBeInTheDocument()
    expect(getOverview).not.toHaveBeenCalled()
  })

  it('remembers the screen on show, so a feedback note can be about it', async () => {
    sessionStorage.clear()
    render(
      <FitnessShell>
        <p>Screen</p>
      </FitnessShell>,
    )
    await screen.findByText('Screen')
    // The tracker writes in an effect, which can run just after the screen shows.
    await waitFor(() =>
      expect(sessionStorage.getItem('feedback-last-screen:fitness')).toBe('/fitness/plan'),
    )
  })
})
