import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { createCalendarMocks } from '../../server/calendar.container'
import { CalendarTestStore } from '../calendar-test-store.component'
import { CalendarSettingsScreen } from './calendar-settings.screen'

const now = new Date(2026, 7, 10, 12)

const renderSettings = () =>
  render(
    <CalendarTestStore data={createCalendarMocks(now)} now={now}>
      <CalendarSettingsScreen />
    </CalendarTestStore>,
  )

it('offers feedback about each calendar view from Settings', () => {
  renderSettings()
  fireEvent.click(screen.getByRole('button', { name: 'Write a note' }))
  const about = screen.getByRole('combobox', { name: 'About' })
  expect([...about.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
    'Whole app',
    'List',
    'Week',
    'Month',
  ])
})

it('offers the daily summaries on this phone from Settings', () => {
  renderSettings()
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
      <CalendarTestStore data={createCalendarMocks(now)} now={now}>
        <CalendarSettingsScreen />
      </CalendarTestStore>
    </AppTheme>,
  )
  expect((await screen.findAllByRole('heading')).length).toBeGreaterThan(0)
  expect(screen.queryByRole('heading', { name: 'Appearance' })).not.toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'Follow my phone' })).not.toBeInTheDocument()
  localStorage.clear()
})

it('lets each person keep the phone view on a laptop', () => {
  renderSettings()
  const group = screen.getByRole('radiogroup', { name: 'Calendar on a laptop' })
  const phoneView = within(group).getByRole('radio', { name: /Phone view/ })
  expect(within(group).getByRole('radio', { name: /Wide/ })).toBeChecked()
  fireEvent.click(phoneView)
  expect(phoneView).toBeChecked()
})
