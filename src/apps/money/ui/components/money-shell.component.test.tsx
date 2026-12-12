import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { lastScreen } from '@/lib/feedback/feedback-screen'
import { MoneyShell, moneyViewOf } from './money-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/money/us' }))
vi.mock('../../server/money.actions', () => ({ readReceiptAction: vi.fn() }))

describe('MoneyShell', () => {
  it('has a bottom bar with Mine, Us, Split and Settings, and marks the one open', async () => {
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    expect(await screen.findByText('Screen')).toBeInTheDocument()
    const links = within(screen.getByRole('navigation', { name: 'Money' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['Mine', 'Us', 'Split', 'Settings'])
    expect(links[1]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).not.toHaveAttribute('aria-current')
  })

  it('gives the screen the colours of its view', async () => {
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    const screenText = await screen.findByText('Screen')
    expect(screenText.closest('[data-money-view]')).toHaveAttribute('data-money-view', 'us')
  })

  it('remembers the screen for feedback notes', async () => {
    sessionStorage.clear()
    render(
      <MoneyShell>
        <p>Screen</p>
      </MoneyShell>,
    )
    await screen.findByText('Screen')
    expect(lastScreen('money')).toBe('/money/us')
  })
})

describe('moneyViewOf', () => {
  it('reads the view from the address', () => {
    expect(moneyViewOf('/money')).toBe('mine')
    expect(moneyViewOf('/money/us')).toBe('us')
    expect(moneyViewOf('/money/split')).toBe('split')
    expect(moneyViewOf('/money/settings')).toBe('mine')
  })
})
