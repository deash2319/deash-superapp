import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import type { HealthLog } from '../../domain/health-log.entity'
import type { SaveDayAnswer } from '../../domain/health-start.entity'
import { testLog, testStart } from '../health-test-start'
import { HealthTestStore } from '../health-test-store.component'
import { HealthDayQuestion } from './health-day-question.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const DAY = '2026-12-22'
const saves = () => vi.fn<SaveDayAnswer>(async () => true)
beforeEach(() => vi.clearAllMocks())

const renderQuestion = (
  kcal: number | null,
  {
    save = saves(),
    isInPanel = true,
    ...said
  }: Partial<HealthLog> & {
    save?: SaveDayAnswer
    isInPanel?: boolean
  } = {},
) =>
  render(
    <HealthTestStore
      start={testStart({ own: { ...testLog('You', 40, { [DAY]: kcal }), ...said } })}
      save={save}
    >
      <HealthDayQuestion day={DAY} isInPanel={isInPanel} />
    </HealthTestStore>,
  )

it('leaves a day out, and takes that back, saving both', async () => {
  const save = saves()
  renderQuestion(null, { save })
  expect(screen.queryByRole('button', { name: 'Add food' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Leave it out' }))
  expect(screen.getByRole('status')).toHaveTextContent('You left this day out.')
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByRole('status')).toHaveTextContent('Nothing is logged for Tue 22 Dec.')
  expect(save.mock.calls).toEqual([
    [DAY, 'out'],
    [DAY, null],
  ])
})

it('can leave out a day that counts, though there is nothing to ask', async () => {
  renderQuestion(1900)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Leave it out' }))
  expect(screen.getByRole('status')).toHaveTextContent('You left this day out.')
})

it('takes back “that was everything” too', async () => {
  renderQuestion(700, { answers: { [DAY]: 'all' } })
  expect(screen.getByRole('status')).toHaveTextContent('You said this was everything.')
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByRole('status')).toHaveTextContent('Tue 22 Dec has only 700 kcal.')
})

it('asks about a day with only skipped meals before it counts', async () => {
  renderQuestion(null, { skips: [{ day: DAY, meal: 'lunch' }] })
  expect(screen.getByRole('status')).toHaveTextContent(
    'Tue 22 Dec has only skipped meals. It isn’t counted yet. Was that everything?',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Yes, count it' }))
  expect(screen.getByRole('status')).toHaveTextContent('You said this was everything.')
})

it('offers Undo in a message where the question goes away once answered', async () => {
  renderQuestion(700, { isInPanel: false })
  await userEvent.click(screen.getByRole('button', { name: 'Leave it out' }))
  expect(toast).toHaveBeenCalledWith('Left out Tue 22 Dec', expect.anything())
})

it('puts the question back when an answer could not be saved', async () => {
  renderQuestion(700, { save: vi.fn(async () => false) })
  await userEvent.click(screen.getByRole('button', { name: 'Leave it out' }))
  expect(await screen.findByText('Tue 22 Dec has only 700 kcal.')).toBeInTheDocument()
  expect(toast.error).toHaveBeenCalledTimes(1)
})
