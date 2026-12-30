import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createMockFitnessContainer } from '../../server/fitness.container'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessStore } from './fitness-store.component'
import { WorkoutEdit } from './fitness-workout-edit.component'

const renderEdit = (kind: 'lift' | 'cardio') => {
  const app = createMockFitnessContainer('sample', new Date())
  const calls = {
    lifting: vi.spyOn(app, 'reviseLifting'),
    cardio: vi.spyOn(app, 'reviseCardio'),
  }
  const onSaved = vi.fn()
  const Harness = () => {
    const { data } = useFitnessStore()
    const workout = data.workouts.find((w) => w.kind === kind && w.endedAt)!
    return (
      <WorkoutEdit workout={workout} onSaved={onSaved} onCancel={vi.fn()} onChanged={vi.fn()} />
    )
  }
  render(
    <FitnessStore app={app}>
      <Harness />
    </FitnessStore>,
  )
  return { calls, onSaved }
}

it('saves a lifting workout', async () => {
  const { calls, onSaved } = renderEdit('lift')
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Heavy day' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled())
  expect(calls.lifting.mock.calls[0]?.[0].name).toBe('Heavy day')
})

it('saves a cardio session', async () => {
  const { calls, onSaved } = renderEdit('cardio')
  fireEvent.change(await screen.findByLabelText('Distance (km)'), { target: { value: '4' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled())
  expect(calls.cardio.mock.calls[0]?.[0]).toMatchObject({
    workoutId: 'run-1',
    cardio: { distanceMeters: 4000 },
  })
})
