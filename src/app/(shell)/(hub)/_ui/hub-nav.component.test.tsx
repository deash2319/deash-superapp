import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HubNav, HubNavBar } from './hub-nav.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/settings' }))

describe('HubNav', () => {
  it('gives phones a bar with Home, Ask, Feedback and Settings', () => {
    render(<HubNav />)

    const links = within(screen.getByRole('navigation', { name: 'Bar' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Home', 'Ask', 'Feedback', 'Settings'])
    expect(links[3]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).not.toHaveAttribute('aria-current')
  })

  it('leaves wide screens to the shared sidebar', () => {
    render(<HubNav />)

    expect(screen.getByRole('navigation', { name: 'Bar' })).toHaveClass('lg:hidden')
    expect(screen.queryByRole('navigation', { name: 'Sidebar' })).not.toBeInTheDocument()
  })

  it('marks no link as current before the address is known', () => {
    render(<HubNavBar pathname={null} />)

    const links = within(screen.getByRole('navigation', { name: 'Bar' })).getAllByRole('link')
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toEqual([])
  })

  it('keeps Ask marked on a saved chat and on Past chats', () => {
    render(<HubNavBar pathname="/ask/history" />)

    const ask = within(screen.getByRole('navigation', { name: 'Bar' })).getByRole('link', {
      name: 'Ask',
    })
    expect(ask).toHaveAttribute('aria-current', 'page')
  })
})
