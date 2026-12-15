import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { AlignerStore } from '../components/aligner-store.component'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerSettingsScreen } from './aligner-settings.screen'

const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const Probe = () => {
  const { data } = useAlignerStore()
  if (!data.treatment) return <p>Setup</p>
  return (
    <>
      <p>Saved goal {data.treatment.goalHours}h</p>
      <AlignerSettingsScreen />
    </>
  )
}

const renderSettings = () =>
  render(
    <AlignerStore start="sample">
      <Probe />
    </AlignerStore>,
  )

beforeEach(() => {
  toast.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

it('saves the treatment numbers', async () => {
  renderSettings()
  fireEvent.change(await screen.findByLabelText('Daily goal (hours)'), { target: { value: '20' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(await screen.findByText('Saved goal 20h')).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Saved')
})

it('no longer offers sample data, since it saves to the database', async () => {
  renderSettings()
  await screen.findByRole('button', { name: 'Save settings' })
  expect(screen.queryByText('Test data')).not.toBeInTheDocument()
})

it('links back to Today', async () => {
  renderSettings()
  expect(await screen.findByRole('link', { name: 'Today' })).toHaveAttribute('href', '/aligner')
})

it('offers feedback about each Aligner screen from Settings', async () => {
  renderSettings()
  fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
  const about = screen.getByRole('combobox', { name: 'About' })
  expect([...about.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
    'Whole app',
    'Today',
    'Photos',
    'Progress',
  ])
})

it('offers phone reminders at 30 and 60 minutes from Settings', async () => {
  renderSettings()
  expect(await screen.findByRole('heading', { name: 'Reminders' })).toBeInTheDocument()
  expect(screen.getByText(/out for 30 minutes, and again at an hour/)).toBeInTheDocument()
})

it('lets each person go back to following the phone for Aligner from Settings', async () => {
  localStorage.setItem('theme:aligner', 'light')
  const themeServer: ThemeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="aligner" themeServer={themeServer}>
      <AlignerStore start="sample">
        <Probe />
      </AlignerStore>
    </AppTheme>,
  )
  expect(await screen.findByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
  const follow = screen.getByRole('switch', { name: 'Follow my phone' })
  expect(follow).not.toBeChecked()
  await userEvent.click(follow)
  expect(document.documentElement).not.toHaveAttribute('data-theme')
  expect(themeServer.save).toHaveBeenCalledWith('aligner', 'system')
})
