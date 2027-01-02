import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AppTheme, AppThemePill } from '@/lib/ui/app-theme'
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
  render(<HealthShell pages={[]}>The page</HealthShell>)
  expect(screen.getByText('The page')).toBeInTheDocument()
})

it('puts Feedback beside the sun and moon pill of every page', () => {
  setWidth(true)
  const themeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="health" pill="inline" themeServer={themeServer}>
      <HealthShell pages={[]}>
        <AppThemePill />
      </HealthShell>
    </AppTheme>,
  )
  expect(screen.getByRole('button', { name: 'Feedback' })).toBeInTheDocument()
  expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeInTheDocument()
})

it('points a phone to Macros and Fitness', () => {
  setWidth(false)
  render(<HealthShell pages={[]}>The page</HealthShell>)
  expect(screen.queryByText('The page')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Open Macros' })).toHaveAttribute('href', '/macros')
  expect(screen.getByRole('link', { name: 'Open Fitness' })).toHaveAttribute('href', '/fitness')
})
