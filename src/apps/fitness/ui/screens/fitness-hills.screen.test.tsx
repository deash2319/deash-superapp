import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { SheetsOnTheRight } from '@/lib/ui/sheet'
import { FitnessStore } from '../components/fitness-store.component'
import { FitnessHillsScreen } from './fitness-hills.screen'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 30, 20))
})
afterAll(() => vi.useRealTimers())

const renderHills = (from = '2026-12-07', to = '2027-01-03') =>
  render(
    <FitnessStore start="sample">
      <SheetsOnTheRight>
        <FitnessHillsScreen tabs={<span>tabs</span>} picker={null} from={from} to={to} />
      </SheetsOnTheRight>
    </FitnessStore>,
  )

describe('FitnessHillsScreen', () => {
  it('shows each lift and run of the chosen weeks, and opens on the newest workout', async () => {
    renderHills()
    const hills = within(await screen.findByRole('region', { name: 'Workouts' }))
    expect(hills.getByRole('button', { name: 'Bench press, Mon 21 Dec' })).toBeInTheDocument()
    expect(hills.getByRole('button', { name: 'Run, Mon 28 Dec' })).toBeInTheDocument()
    expect(hills.queryByRole('button', { name: /30 Nov/ })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Picked workout' })).toHaveTextContent('Run')
  })

  it('names each row by its whole week, so it cannot be read as one day', async () => {
    renderHills()
    const chart = within(await screen.findByRole('group', { name: /^Your training week by week/ }))
    expect(chart.getByText('21–27 Dec')).toBeInTheDocument()
    expect(chart.getByText('28 Dec – 3 Jan')).toBeInTheDocument()
    expect(chart.queryByText('21 Dec')).not.toBeInTheDocument()
  })

  it('says what a lift was and how it changed, and opens the workout to edit', async () => {
    renderHills()
    await userEvent.click(await screen.findByRole('button', { name: 'Bench press, Mon 21 Dec' }))
    const panel = within(screen.getByRole('region', { name: 'Picked workout' }))
    expect(panel.getByText('60 kg × 8, 8, 8')).toBeInTheDocument()
    expect(panel.getByText('+2.5 kg')).toBeInTheDocument()
    await userEvent.click(panel.getByRole('button', { name: 'Open workout' }))
    const sheet = screen.getByRole('dialog', { name: 'Push day' })
    expect(sheet).toHaveAttribute('data-placement', 'right')
    expect(within(sheet).getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  })

  it('shows one lift alone when picked', async () => {
    renderHills()
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'Exercise' }),
      'Back squat',
    )
    const chart = within(screen.getByRole('group', { name: 'Back squat over the chosen dates' }))
    expect(chart.getAllByRole('button')).toHaveLength(3)
    expect(chart.getByText('80 kg')).toBeInTheDocument()
  })

  it('says so when nothing was done in the dates', async () => {
    renderHills('2025-01-06', '2025-01-12')
    expect(await screen.findByText('No workouts in these dates')).toBeInTheDocument()
  })
})
