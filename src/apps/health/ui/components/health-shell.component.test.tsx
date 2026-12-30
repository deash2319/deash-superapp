import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { HealthShell } from './health-shell.component'

vi.mock('next/navigation', () => ({ usePathname: () => '/health' }))
afterEach(() => vi.unstubAllGlobals())

const setWidth = (isWide: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches: isWide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))

it('shows its pages on a laptop', () => {
  setWidth(true)
  render(<HealthShell>The page</HealthShell>)
  expect(screen.getByText('The page')).toBeInTheDocument()
})

it('points a phone to Macros and Fitness', () => {
  setWidth(false)
  render(<HealthShell>The page</HealthShell>)
  expect(screen.queryByText('The page')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Open Macros' })).toHaveAttribute('href', '/macros')
  expect(screen.getByRole('link', { name: 'Open Fitness' })).toHaveAttribute('href', '/fitness')
})
