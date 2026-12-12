import { fireEvent, render, screen } from '@testing-library/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { MacrosStore } from '../components/macros-store.component'
import { MacrosWeekScreen } from './macros-week.screen'

vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 12, 20))
})
afterAll(() => vi.useRealTimers())

const renderWeek = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <MacrosStore start={start}>
      <MacrosWeekScreen />
    </MacrosStore>,
  )

it('shows each day of the week ending today', async () => {
  renderWeek()
  expect(await screen.findByLabelText('Sat: 1,430 kcal')).toBeInTheDocument()
  // The sample leaves three days ago empty, as real logs have gaps.
  expect(screen.getByLabelText('Wed: nothing logged')).toBeInTheDocument()
  expect(screen.getByText('6 of 7')).toBeInTheDocument()
})

it('moves back a week, and not past today', async () => {
  renderWeek()
  expect(await screen.findByRole('button', { name: 'Next week' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Previous week' }))
  expect(await screen.findByLabelText(/^Sat: /)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled()
})

it('says when nothing was logged', async () => {
  renderWeek('empty')
  expect(await screen.findByText('Nothing logged this week.')).toBeInTheDocument()
})
