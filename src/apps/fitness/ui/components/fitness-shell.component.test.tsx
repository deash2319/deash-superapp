import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FitnessNav, FitnessShell } from './fitness-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/fitness/plan' }))

describe('FitnessNav', () => {
  it('lists the four tabs and marks the one on screen', () => {
    render(<FitnessNav />)
    const links = within(screen.getByRole('navigation', { name: 'Gym' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Today', 'History', 'Plan', 'Me'])
    expect(links[2]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).not.toHaveAttribute('aria-current')
  })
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
    expect(screen.getByRole('navigation', { name: 'Gym' })).toBeInTheDocument()
  })
})
