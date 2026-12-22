import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { CalendarSettingsScreen } from './calendar-settings.screen'

it('offers feedback about each calendar view from Settings', () => {
  render(<CalendarSettingsScreen />)
  fireEvent.click(screen.getByRole('button', { name: 'Write a note' }))
  const about = screen.getByRole('combobox', { name: 'About' })
  expect([...about.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
    'Whole app',
    'Agenda',
    'Week',
    'Month',
  ])
})

it('offers the daily summaries on this phone from Settings', () => {
  render(<CalendarSettingsScreen />)
  expect(screen.getByText(/today's plans on this phone at 7:30 AM/)).toBeInTheDocument()
})

it('has no Appearance card: the sun and moon pill picks light or dark', async () => {
  localStorage.setItem('theme:calendar', 'dark')
  const themeServer: ThemeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="calendar" themeServer={themeServer}>
      <>
        <CalendarSettingsScreen />
      </>
    </AppTheme>,
  )
  expect((await screen.findAllByRole('heading')).length).toBeGreaterThan(0)
  expect(screen.queryByRole('heading', { name: 'Appearance' })).not.toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'Follow my phone' })).not.toBeInTheDocument()
  localStorage.clear()
})
