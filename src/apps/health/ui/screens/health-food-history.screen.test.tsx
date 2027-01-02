import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { testLog, testStart } from '../health-test-start'
import { HealthTestStore } from '../health-test-store.component'
import { HealthFoodHistoryScreen } from './health-food-history.screen'

type TrailProps = ComponentProps<ComponentProps<typeof HealthFoodHistoryScreen>['Trail']>

/** Stands in for the trail Macros draws. */
const FakeTrail = ({ tabs, judge, day, onChanged }: TrailProps) => (
  <div>
    {tabs}
    <p>
      {day}: {String(judge.netOf('2026-12-28'))}, {String(judge.netOf('2026-12-22'))},{' '}
      {String(judge.needsLook('2026-12-22'))}, {String(judge.isLeftOut('2026-12-21'))}
    </p>
    {judge.questionFor('2026-12-22')}
    <button type="button" onClick={onChanged}>
      Changed
    </button>
  </div>
)

beforeEach(() => localStorage.clear())

it('lends the trail its rules, and reads again after a change', async () => {
  const own = {
    ...testLog('You', 40, { '2026-12-22': null }),
    answers: { '2026-12-21': 'out' as const },
  }
  const start = testStart({ own })
  const load = vi.fn(async () => start)
  render(
    <HealthTestStore start={start} load={load}>
      <HealthFoodHistoryScreen Trail={FakeTrail} day="2026-12-28" />
    </HealthTestStore>,
  )
  expect(screen.getByText('2026-12-28: -400, null, true, true')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Nothing is logged for Tue 22 Dec.')
  expect(screen.getByRole('link', { name: 'Macros' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Fitness' })).toHaveAttribute(
    'href',
    '/health/history/training',
  )
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1))
  await userEvent.click(screen.getByRole('button', { name: 'Changed' }))
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2))
})
