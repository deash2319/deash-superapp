import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MoneyUsSwitch } from './money-us-switch.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/money/us/friends' }))

describe('MoneyUsSwitch', () => {
  it('marks only the view that is open', () => {
    render(<MoneyUsSwitch />)
    const friends = screen.getByRole('link', { name: 'Friends' })
    const both = screen.getByRole('link', { name: 'The two of us' })
    expect(friends).toHaveAttribute('aria-current', 'page')
    expect(both).not.toHaveAttribute('aria-current')
    expect(both).toHaveAttribute('href', '/money/us')
  })
})
