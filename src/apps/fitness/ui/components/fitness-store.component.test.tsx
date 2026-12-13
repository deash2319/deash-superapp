import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessStore } from './fitness-store.component'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const Probe = () => {
  const { data, run, restart } = useFitnessStore()
  return (
    <>
      <p>{data.workouts.length} workouts</p>
      <button
        onClick={() => void run((app) => app.startWorkout({ name: 'Extra', routineDayId: null }))}
      >
        Start
      </button>
      <button onClick={() => void run((app) => app.deleteSet('missing'), 'Gone')}>Delete</button>
      <button onClick={() => restart('empty')}>Empty</button>
    </>
  )
}

const renderProbe = () =>
  render(
    <FitnessStore start="sample">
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
  renderProbe()
  fireEvent.click(await screen.findByRole('button', { name: 'Empty' }))
  expect(await screen.findByText('0 workouts')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByText('1 workouts')).toBeInTheDocument()
})

it('reports an entry that is gone', async () => {
  renderProbe()
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith('That entry is gone. Try again.'))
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
  expect(toast.error).toHaveBeenCalledWith(
    'The coach is not available here. It works in the live app once you are signed in.',
  )
})
