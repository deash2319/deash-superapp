import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HubSettings } from './hub-settings.component'

vi.mock('@/lib/auth/actions', () => ({ signOut: vi.fn() }))

afterEach(cleanup)

describe('HubSettings', () => {
  it('shows who is signed in, the way to integrations and sign out', () => {
    render(<HubSettings name="Deon" />)
    expect(screen.getByText('Deon')).toBeDefined()
    expect(screen.getByRole('link', { name: /Integrations/ }).getAttribute('href')).toBe(
      '/settings/integrations',
    )
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeDefined()
  })
})
