import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { AppTheme } from '@/lib/ui/app-theme'
import { toast } from '@/lib/ui/toast'
import { getMacrosOverviewAction } from '../../server/macros.actions'
import { MacrosStore } from '../components/macros-store.component'
import { MacrosTodayScreen } from './macros-today.screen'
import { MacrosSettingsScreen } from './macros-settings.screen'

vi.mock('../../server/macros.actions', () => ({
  estimateMealAction: vi.fn(),
  getMacrosOverviewAction: vi.fn(),
}))
vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeEach(() => vi.clearAllMocks())

const renderSettings = () =>
  render(
    <MacrosStore start="sample">
      <MacrosSettingsScreen />
      <MacrosTodayScreen />
    </MacrosStore>,
  )

it('starts from the default targets and saves new ones', async () => {
  renderSettings()
  const calories = await screen.findByLabelText('Calories (kcal)')
  expect(calories).toHaveValue(2200)
  fireEvent.change(calories, { target: { value: '1900' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save targets' }))
  await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Targets saved'))
  expect(screen.getByText(/left of 1,900/)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Set your own' })).not.toBeInTheDocument()
})

it('refuses a calorie target too low to eat on', async () => {
  renderSettings()
  const calories = await screen.findByLabelText('Calories (kcal)')
  fireEvent.change(calories, { target: { value: '500' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save targets' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Use at least 800 kcal.')
})

it('shows what the macros add up to', async () => {
  renderSettings()
  // 130 g protein and 250 g carbs at 4 kcal, 70 g fat at 9 kcal.
  expect(await screen.findByText('These macros add up to about 2,150 kcal.')).toBeInTheDocument()
})

it('can start empty, for trying the app from nothing', async () => {
  renderSettings()
  fireEvent.click(await screen.findByRole('button', { name: 'Start empty' }))
  expect(await screen.findByText('Nothing logged yet')).toBeInTheDocument()
})

it('offers feedback about each Macros screen from Settings', async () => {
  renderSettings()
  fireEvent.click(await screen.findByRole('button', { name: 'Write a note' }))
  const about = screen.getByRole('combobox', { name: 'About' })
  expect([...about.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
    'Whole app',
    'Today',
    'Week',
    'Photos',
    'Settings',
  ])
})

it('hides the sample data controls when the app is on the database', async () => {
  vi.mocked(getMacrosOverviewAction).mockResolvedValue({
    ok: true,
    value: {
      targets: { calories: 2200, proteinG: 130, carbsG: 250, fatG: 70 },
      usesDefaultTargets: true,
      burns: [],
      entries: [],
    },
  })
  render(
    <MacrosStore start="database">
      <MacrosSettingsScreen />
    </MacrosStore>,
  )
  expect(await screen.findByLabelText('Calories (kcal)')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sample data' })).not.toBeInTheDocument()
})

it('lets each person go back to following the phone from Settings', async () => {
  localStorage.setItem('theme:macros', 'dark')
  const themeServer: ThemeServer = {
    load: vi.fn(async () => ({ ok: true as const, value: null })),
    save: vi.fn(async () => ({ ok: true as const, value: null })),
  }
  render(
    <AppTheme slug="macros" themeServer={themeServer}>
      <MacrosStore start="sample">
        <MacrosSettingsScreen />
      </MacrosStore>
    </AppTheme>,
  )
  expect(await screen.findByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
  const follow = screen.getByRole('switch', { name: 'Follow my phone' })
  expect(follow).not.toBeChecked()
  await userEvent.click(follow)
  expect(document.documentElement).not.toHaveAttribute('data-theme')
  expect(themeServer.save).toHaveBeenCalledWith('macros', 'system')
  localStorage.clear()
})
