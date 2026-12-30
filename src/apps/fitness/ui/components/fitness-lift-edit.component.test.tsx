import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessStore } from './fitness-store.component'
import { LiftEdit } from './fitness-lift-edit.component'

const onSave = vi.fn()
const onCancel = vi.fn()
const onChanged = vi.fn()

const Harness = () => {
  const { data } = useFitnessStore()
  // The newest finished lifting workout in the sample training.
  const workout = data.workouts.find((w) => w.kind === 'lift' && w.endedAt)!
  return (
    <LiftEdit
      workout={workout}
      isBusy={false}
      onSave={onSave}
      onCancel={onCancel}
      onChanged={onChanged}
    />
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  render(
    <FitnessStore start="sample">
      <Harness />
    </FitnessStore>,
  )
})

const firstExercise = async () => (await screen.findAllByRole('region'))[0]!
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

describe('LiftEdit', () => {
  it('changes a set in place', async () => {
    const card = await firstExercise()
    fireEvent.click(within(card).getByRole('button', { name: /^Set 1:/ }))
    fireEvent.change(within(card).getByLabelText('Reps'), { target: { value: '3' } })
    await waitFor(() => expect(onChanged).toHaveBeenLastCalledWith(true))
    save()
    expect(onSave.mock.calls[0]?.[0].sets).toEqual([expect.objectContaining({ reps: 3 })])
  })

  it('saves only from Save changes, whatever else is tapped', async () => {
    const card = await firstExercise()
    fireEvent.click(within(card).getByRole('button', { name: 'Add set' }))
    fireEvent.click(within(card).getByRole('button', { name: 'More reps' }))
    fireEvent.click(within(card).getByRole('button', { name: 'Done' }))
    fireEvent.click(within(card).getByRole('button', { name: /^Remove / }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('takes a set out and puts it back', async () => {
    const card = await firstExercise()
    const count = within(card).getAllByRole('button', { name: /^Set \d/ }).length
    fireEvent.click(within(card).getByRole('button', { name: /^Set 1:/ }))
    fireEvent.click(within(card).getByRole('button', { name: 'Delete set 1' }))
    expect(within(card).getAllByRole('button', { name: /^Set \d/ })).toHaveLength(count - 1)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(within(card).getAllByRole('button', { name: /^Set \d/ })).toHaveLength(count)
  })

  it('changes how hard a set was', async () => {
    const card = await firstExercise()
    fireEvent.click(within(card).getByRole('button', { name: /^Set 1:/ }))
    fireEvent.click(within(card).getByRole('button', { name: 'Hard' }))
    save()
    expect(onSave.mock.calls[0]?.[0].sets).toEqual([expect.objectContaining({ effort: 'hard' })])
  })

  it('adds an exercise from the list with a first set to fill in', async () => {
    await firstExercise()
    fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }))
    const list = await screen.findByRole('list', { name: 'Exercises' })
    fireEvent.click(within(list).getAllByRole('button')[0]!)
    save()
    expect(onSave.mock.calls[0]?.[0].sets).toHaveLength(1)
  })

  it('refuses an empty name, and a time still to come', async () => {
    await firstExercise()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' ' } })
    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('Give the workout a name')
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Legs' } })
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2199-01-01' } })
    save()
    expect(await screen.findByRole('alert')).toHaveTextContent('still to come')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('goes back when there is nothing to save', async () => {
    await firstExercise()
    save()
    expect(onCancel).toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()
  })
})
