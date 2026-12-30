import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { createMockFitnessContainer } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessStore } from './fitness-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Probe = () => {
  const { data, run } = useFitnessStore()
  return (
    <>
      <p>{data.workouts.length} workouts</p>
      <button
        onClick={() => void run((app) => app.startWorkout({ name: 'Extra', routineDayId: null }))}
      >
        Start
      </button>
      <button onClick={() => void run((app) => app.deleteSet('missing'), 'Gone')}>Delete</button>
    </>
  )
}

const renderProbe = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <FitnessStore start={start}>
      <Probe />
    </FitnessStore>,
  )

it('loads the sample data after a loading state', async () => {
  renderProbe()
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(await screen.findByText(/^\d+ workouts$/)).toBeInTheDocument()
})

it('turns a failed use case into words', async () => {
  renderProbe()
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('Finish the workout you have open first.'),
  )
})

it('says so when it worked', async () => {
  renderProbe('empty')
  expect(await screen.findByText('0 workouts')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByText('1 workouts')).toBeInTheDocument()
})

it('reports an entry that is gone', async () => {
  renderProbe()
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('That entry is gone. Try again.'))
})

it('says so when the connection drops, and carries on', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const app = createMockFitnessContainer('sample', new Date())
  const Coach = () => {
    const { run, ask } = useFitnessStore()
    const [answer, setAnswer] = useState('waiting')
    return (
      <>
        <button onClick={() => void run((live) => live.deleteSet('s'))}>Remove</button>
        <button onClick={async () => setAnswer(String(await ask((live) => live.getFormTips('e'))))}>
          Ask
        </button>
        <p>{answer}</p>
      </>
    )
  }
  vi.spyOn(app, 'deleteSet').mockRejectedValue(new TypeError('Failed to fetch'))
  vi.spyOn(app, 'getFormTips').mockRejectedValue(new TypeError('Failed to fetch'))
  render(
    <FitnessStore app={app}>
      <Coach />
    </FitnessStore>,
  )
  vi.mocked(toast.error).mockClear()
  fireEvent.click(await screen.findByRole('button', { name: 'Remove' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      'Could not reach the database. Check your connection and try again.',
    ),
  )
  // The coach's button gets its answer, so it does not stay on "Drafting…".
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('null')).toBeInTheDocument()
  expect(toast.error).toHaveBeenCalledTimes(2)
  error.mockRestore()
})

const TIPS = { cues: ['Tuck the elbows'], mistakes: [], injuryNotes: [] }

const AskProbe = () => {
  const { ask } = useFitnessStore()
  const [answer, setAnswer] = useState('none yet')
  return (
    <>
      <p>{answer}</p>
      <button
        onClick={async () => {
          const tips = await ask((app) => app.getFormTips('ex-bench_press'))
          setAnswer(tips ? (tips.cues[0] ?? '') : 'no answer')
        }}
      >
        Ask
      </button>
    </>
  )
}

it('hands back what the coach said', async () => {
  const coach = {
    draftRoutine: vi.fn(),
    planToday: vi.fn(),
    formTips: vi.fn(async () => ({ ok: true as const, value: TIPS })),
    estimateCalories: vi.fn(),
  }
  render(
    <FitnessStore start="sample" coach={coach}>
      <AskProbe />
    </FitnessStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('Tuck the elbows')).toBeInTheDocument()
})

it('says the coach is unavailable when there is none, and hands back nothing', async () => {
  render(
    <FitnessStore start="sample">
      <AskProbe />
    </FitnessStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('no answer')).toBeInTheDocument()
  const unavailable = 'The coach is not available right now. Try again later.'
  expect(toast.error).toHaveBeenCalledWith(unavailable)
})

const NOW = new Date(2026, 11, 14, 9, 0)

it('runs on the app it is given, such as the live one', async () => {
  const app = createMockFitnessContainer('empty', NOW)
  render(
    <FitnessStore app={app}>
      <Probe />
    </FitnessStore>,
  )
  expect(await screen.findByText('0 workouts')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByText('1 workouts')).toBeInTheDocument()
  expect((await app.getOverview()).workouts).toHaveLength(1)
})

it('offers a retry when the data cannot be loaded', async () => {
  const app = createMockFitnessContainer('empty', NOW)
  const getOverview = vi
    .fn<typeof app.getOverview>()
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(app.getOverview)
  render(
    <FitnessStore app={{ ...app, getOverview }}>
      <Probe />
    </FitnessStore>,
  )
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your training')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('0 workouts')).toBeInTheDocument()
})

it('says so when the person has been signed out', async () => {
  const app = createMockFitnessContainer('empty', NOW)
  const startWorkout = vi.fn(async () => ({ ok: false as const, error: 'signed-out' as const }))
  render(
    <FitnessStore app={{ ...app, startWorkout }}>
      <Probe />
    </FitnessStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('You are signed out. Sign in again to save this.'),
  )
})

it('keeps the screen and says so when it cannot refresh after a change', async () => {
  const app = createMockFitnessContainer('empty', NOW)
  const getOverview = vi
    .fn<typeof app.getOverview>()
    .mockImplementationOnce(app.getOverview)
    .mockRejectedValue(new Error('offline'))
  render(
    <FitnessStore app={{ ...app, getOverview }}>
      <Probe />
    </FitnessStore>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      'Saved, but the screen could not refresh. Pull down or reopen the app.',
    ),
  )
  expect(screen.getByText('0 workouts')).toBeInTheDocument()
})

it('starts ready with initial data and makes no load call', async () => {
  const app = createMockFitnessContainer('sample', new Date())
  const initial = await app.getOverview()
  const getOverview = vi.spyOn(app, 'getOverview')
  render(
    <FitnessStore app={app} initial={initial}>
      <Probe />
    </FitnessStore>,
  )
  expect(screen.getByText(`${initial.workouts.length} workouts`)).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await Promise.resolve()
  expect(getOverview).not.toHaveBeenCalled()
})

it('loads from the browser when initial is null', async () => {
  const app = createMockFitnessContainer('empty', new Date())
  const getOverview = vi.spyOn(app, 'getOverview')
  render(
    <FitnessStore app={app} initial={null}>
      <Probe />
    </FitnessStore>,
  )
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(await screen.findByText('0 workouts')).toBeInTheDocument()
  expect(getOverview).toHaveBeenCalledTimes(1)
})
