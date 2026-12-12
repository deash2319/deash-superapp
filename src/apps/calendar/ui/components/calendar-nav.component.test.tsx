import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CalendarNav } from './calendar-nav.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/calendar/week' }))

describe('CalendarNav', () => {
  it('lists the three views and marks the one on screen', () => {
    render(<CalendarNav />)

    const links = within(screen.getByRole('navigation', { name: 'Calendar views' })).getAllByRole(
      'link',
    )
    expect(links.map((link) => link.textContent)).toEqual(['Agenda', 'Week', 'Month'])
    expect(links[1]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).not.toHaveAttribute('aria-current')
  })
})
