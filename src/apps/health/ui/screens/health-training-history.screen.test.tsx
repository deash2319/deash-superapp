import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { HealthTrainingHistoryScreen } from './health-training-history.screen'

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 30, 20))
})
afterAll(() => vi.useRealTimers())

type HillsProps = ComponentProps<ComponentProps<typeof HealthTrainingHistoryScreen>['Hills']>
const FakeHills = ({ tabs, picker, from, to }: HillsProps) => (
  <div>
    {tabs}
    {picker}
    <p>
      {from} to {to}
    </p>
  </div>
)

it('gives the hills whole weeks, and the switch back to food', async () => {
  render(<HealthTrainingHistoryScreen Hills={FakeHills} />)
  expect(screen.getByText('2026-12-07 to 2027-01-03')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Fitness' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(screen.getByRole('button', { name: '12 weeks' }))
  expect(screen.getByText('2026-10-12 to 2027-01-03')).toBeInTheDocument()
})
