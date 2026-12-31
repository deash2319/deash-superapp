import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { testLog, testStart } from '../health-test-start'
import { HealthTestStore } from '../health-test-store.component'
import { HealthDayQuestion } from './health-day-question.component'

beforeEach(() => localStorage.clear())

const renderQuestion = (day: string, change: Record<string, number | null>) =>
  render(
    <HealthTestStore start={testStart({ own: testLog('You', 40, change) })}>
      <HealthDayQuestion day={day} isInPanel />
    </HealthTestStore>,
  )

it('leaves a day out, and takes that back', async () => {
  renderQuestion('2026-12-22', { '2026-12-22': null })
  expect(screen.queryByRole('button', { name: 'Add food' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Leave it out' }))
  expect(screen.getByRole('status')).toHaveTextContent('You left this day out.')
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByRole('status')).toHaveTextContent('Nothing is logged for Tue 22 Dec.')
})

it('has nothing to ask about a day that counts', () => {
  renderQuestion('2026-12-22', {})
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
