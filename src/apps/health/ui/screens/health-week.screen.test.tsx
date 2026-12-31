import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { testLog, testStart, TEST_TODAY } from '../health-test-start'
import { HealthTestStore } from '../health-test-store.component'
import { HealthWeekScreen } from './health-week.screen'

const renderWeek = (start = testStart()) =>
  render(
    <HealthTestStore start={start}>
      <HealthWeekScreen />
    </HealthTestStore>,
  )

beforeEach(() => localStorage.clear())

describe('HealthWeekScreen', () => {
  it('leads with the week’s total against target, without today', () => {
    renderWeek()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('28 Dec – 3 Jan')
    // Monday 1,900 less 300 burnt, Tuesday 1,900, against 2,000.
    expect(screen.getByText('500', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByText('kcal under target so far')).toBeInTheDocument()
    expect(screen.getByText('2 days counted, today joins tonight')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Today 30: 1,200 kcal/ })).toHaveTextContent(
      '800 left',
    )
  })

  it('shows how the week would end, and saves nothing', async () => {
    renderWeek()
    const whatIf = within(screen.getByRole('region', { name: 'What if' }))
    expect(whatIf.getByText('500 under')).toBeInTheDocument()
    fireEvent.change(whatIf.getByRole('slider', { name: 'Food on Thu, kcal' }), {
      target: { value: '1800' },
    })
    await userEvent.click(whatIf.getAllByRole('checkbox')[1] as HTMLElement)
    expect(whatIf.getByText('1,040 under')).toBeInTheDocument()
    await userEvent.click(whatIf.getByRole('button', { name: 'Start again' }))
    expect(whatIf.getByText('500 under')).toBeInTheDocument()
  })

  it('asks about a day with nothing logged, and leaves it out of the total', async () => {
    renderWeek(testStart({ own: testLog('You', 40, { '2026-12-29': null }) }))
    expect(screen.getByRole('status')).toHaveTextContent('Nothing is logged for Tue 29 Dec')
    expect(screen.getByText('400', { selector: 'b' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Leave it out' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('counts a small day once told it was everything, and remembers', async () => {
    const own = testLog('You', 40, { '2026-12-29': 700 })
    const view = renderWeek(testStart({ own }))
    expect(screen.getByRole('status')).toHaveTextContent('Tue 29 Dec has only 700 kcal.')
    await userEvent.click(screen.getByRole('button', { name: 'Yes, count it' }))
    expect(screen.getByText('1,700', { selector: 'b' })).toBeInTheDocument()
    view.unmount()
    renderWeek(testStart({ own }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('opens the form for the day picked', async () => {
    renderWeek()
    await userEvent.click(screen.getByRole('button', { name: /^Tue 29/ }))
    expect(screen.getByRole('button', { name: 'Adding food on 2026-12-29' })).toBeInTheDocument()
  })

  it('goes back a week and no further than the first', async () => {
    renderWeek(testStart({ own: testLog('You', 8) }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('21 Dec – 27 Dec')
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled()
    expect(screen.queryByRole('region', { name: 'What if' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'This week' }))
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled()
  })

  it('adds the other person’s line only when asked, and says when they logged nothing', async () => {
    const other = testLog('Sam', 0, { [TEST_TODAY]: null })
    renderWeek(testStart({ other }))
    expect(screen.getByRole('button', { name: 'Sam' })).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(screen.getByRole('button', { name: 'Sam' }))
    expect(screen.getByRole('status')).toHaveTextContent('Sam has no finished days logged')
  })

  it('has no lifetime line before four full weeks', async () => {
    renderWeek(testStart({ own: testLog('You', 10) }))
    await userEvent.click(screen.getByRole('button', { name: 'Lifetime' }))
    expect(screen.getByRole('status')).toHaveTextContent('Lifetime appears after 4 full weeks.')
  })
})

it('says when nothing could be loaded, and tries again', async () => {
  const load = vi.fn().mockResolvedValueOnce(null).mockResolvedValue(testStart())
  render(
    <HealthTestStore start={null} load={load}>
      <HealthWeekScreen />
    </HealthTestStore>,
  )
  expect(await screen.findByText('Could not load your numbers')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /try again/i }))
  expect(await screen.findByText('kcal under target so far')).toBeInTheDocument()
})
