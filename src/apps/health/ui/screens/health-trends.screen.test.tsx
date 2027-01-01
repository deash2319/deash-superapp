import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { testLog, testStart } from '../health-test-start'
import { HealthTestStore } from '../health-test-store.component'
import { HealthTrendsScreen } from './health-trends.screen'

const router = { push: vi.fn() }
vi.mock('next/navigation', () => ({ useRouter: () => router }))

const renderTrends = (start = testStart()) =>
  render(
    <HealthTestStore start={start}>
      <HealthTrendsScreen />
    </HealthTestStore>,
  )

beforeEach(() => localStorage.clear())

describe('HealthTrendsScreen', () => {
  it('knits four weeks of days, with a total for each week', () => {
    renderTrends()
    // 23 finished days at 100 under, one with 300 burnt.
    expect(screen.getByText('2,600', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByText('kcal under target since 7 Dec')).toBeInTheDocument()
    const blanket = within(screen.getByRole('group', { name: 'Each day over or under target' }))
    expect(blanket.getByRole('button', { name: 'Mon 28 Dec, 400 under' })).toBeInTheDocument()
    expect(blanket.getAllByText('−700')).toHaveLength(3)
    expect(blanket.getAllByText('−100 a day')).toHaveLength(3)
    expect(blanket.getAllByText('7 of 7')).toHaveLength(3)
  })

  it('switches to one long line, and to other dates', async () => {
    renderTrends()
    await userEvent.click(screen.getByRole('button', { name: 'Ridge' }))
    expect(screen.getByRole('img', { name: /2,600 under/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '12 weeks' }))
    expect(screen.getByText('kcal under target since 20 Nov')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pick dates' }))
    const form = await screen.findByRole('form', { name: 'Pick dates' })
    fireEvent.change(within(form).getByLabelText('From'), { target: { value: '2026-12-16' } })
    fireEvent.change(within(form).getByLabelText('To'), { target: { value: '2026-12-17' } })
    await userEvent.click(within(form).getByRole('button', { name: 'Show these dates' }))
    expect(screen.getByRole('button', { name: '14 Dec – 20 Dec' })).toBeInTheDocument()
    expect(screen.getByText('100 under a day, 7 finished days counted')).toBeInTheDocument()
  })

  it('shows the other person beside you, to look at only', async () => {
    renderTrends()
    await userEvent.click(screen.getByRole('button', { name: 'Sam' }))
    expect(screen.getAllByText('Sam').length).toBeGreaterThan(1)
    expect(screen.getAllByRole('button', { name: 'Mon 28 Dec, 400 under' })).toHaveLength(1)
  })

  it('counts protein days and workouts, and shows weight for the dates', () => {
    renderTrends()
    const counts = within(screen.getByRole('region', { name: 'Protein and workouts' }))
    expect(counts.getByText('of 23')).toBeInTheDocument()
    expect(counts.getByText('workout')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Weight' })).toHaveTextContent('70.0 kg, down 0.6')
  })

  it('opens a counted day in History', async () => {
    renderTrends()
    await userEvent.click(screen.getByRole('button', { name: 'Mon 28 Dec, 400 under' }))
    expect(router.push).toHaveBeenCalledWith('/health/history?day=2026-12-28')
  })

  it('opens a day left out in History, where it can be put back', async () => {
    const own = { ...testLog('You', 40), answers: { '2026-12-22': 'out' as const } }
    renderTrends(testStart({ own }))
    await userEvent.click(screen.getByRole('button', { name: 'Tue 22 Dec, left out' }))
    expect(router.push).toHaveBeenLastCalledWith('/health/history?day=2026-12-22')
  })

  it('opens the form from a day with nothing logged', async () => {
    renderTrends(testStart({ own: testLog('You', 40, { '2026-12-22': null }), weights: [] }))
    await userEvent.click(screen.getByRole('button', { name: 'Tue 22 Dec, nothing logged' }))
    expect(screen.getByRole('button', { name: 'Adding food on 2026-12-22' })).toBeInTheDocument()
    expect(screen.getByText(/Shows once you have two weigh-ins/)).toBeInTheDocument()
  })
})
