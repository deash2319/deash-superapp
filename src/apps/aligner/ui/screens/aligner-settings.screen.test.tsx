import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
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
})

it('saves the treatment numbers', async () => {
  renderSettings()
  fireEvent.change(await screen.findByLabelText('Daily goal (hours)'), { target: { value: '20' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(await screen.findByText('Saved goal 20h')).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Saved')
})

it('starts empty after asking, which brings back setup', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderSettings()
  fireEvent.click(await screen.findByRole('button', { name: 'Start empty' }))
  expect(await screen.findByText('Setup')).toBeInTheDocument()
})

it('keeps the data when the wearer says no to starting empty', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderSettings()
  fireEvent.click(await screen.findByRole('button', { name: 'Start empty' }))
  expect(screen.getByText('Saved goal 22h')).toBeInTheDocument()
})

it('reloads the sample data', async () => {
  renderSettings()
  fireEvent.change(await screen.findByLabelText('Daily goal (hours)'), { target: { value: '20' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await screen.findByText('Saved goal 20h')
  fireEvent.click(screen.getByRole('button', { name: 'Reload sample data' }))
  expect(await screen.findByText('Saved goal 22h')).toBeInTheDocument()
  expect(toast).toHaveBeenCalledWith('Sample data loaded')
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
