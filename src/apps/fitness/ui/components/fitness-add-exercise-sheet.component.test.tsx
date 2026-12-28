import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FitnessStore } from './fitness-store.component'
import { AddExerciseSheet } from './fitness-add-exercise-sheet.component'

const renderSheet = (excludeIds: string[] = []) => {
  const onPick = vi.fn()
  const onClose = vi.fn()
  render(
    <FitnessStore start="sample">
      <AddExerciseSheet open excludeIds={excludeIds} onPick={onPick} onClose={onClose} />
    </FitnessStore>,
  )
  return { onPick, onClose }
}

describe('AddExerciseSheet', () => {
  it('picks one of the household exercises', async () => {
    const { onPick, onClose } = renderSheet()
    const list = await screen.findByRole('list', { name: 'Exercises' })
    fireEvent.click(within(list).getByRole('button', { name: /^Back squat/ }))
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ name: 'Back squat' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('lists the exercises done most often first, not by name', async () => {
    renderSheet()
    const list = await screen.findByRole('list', { name: 'Exercises' })
    const names = within(list)
      .getAllByRole('button')
      .map((button) => button.textContent ?? '')
    // The sample data has bench press in six workouts and the others in five or fewer.
    expect(names[0]).toMatch(/^Bench press/)
    expect(names.findIndex((name) => name.startsWith('Back squat'))).toBeGreaterThan(0)
  })

  it('leaves out exercises already in the workout', async () => {
    renderSheet(['ex-bench_press'])
    const list = await screen.findByRole('list', { name: 'Exercises' })
    expect(within(list).queryByRole('button', { name: /^Bench press/ })).not.toBeInTheDocument()
  })

  it('adds a new chest exercise with its equipment, and picks it', async () => {
    const { onPick } = renderSheet()
    const form = await screen.findByRole('form', { name: 'New exercise' })
    fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Cable fly' } })
    expect(within(form).getByRole('option', { name: 'Chest' })).toBeInTheDocument()
    fireEvent.change(within(form).getByLabelText('Muscle group'), { target: { value: 'chest' } })
    fireEvent.change(within(form).getByLabelText('Equipment'), { target: { value: 'cable' } })
    fireEvent.click(within(form).getByLabelText('Shoulder'))
    fireEvent.click(within(form).getByRole('button', { name: 'Add new exercise' }))
    await vi.waitFor(() =>
      expect(onPick).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Cable fly',
          muscleGroup: 'chest',
          equipment: 'cable',
          category: 'push',
          loadedAreas: ['shoulder'],
        }),
      ),
    )
  })

  it('filters the list by muscle group and equipment', async () => {
    renderSheet()
    const list = await screen.findByRole('list', { name: 'Exercises' })
    fireEvent.click(screen.getByRole('radio', { name: 'Chest' }))
    expect(within(list).getByRole('button', { name: /^Bench press/ })).toHaveTextContent(
      'Chest · Barbell',
    )
    expect(within(list).queryByRole('button', { name: /^Back squat/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Dumbbell' }))
    expect(within(list).queryByRole('button', { name: /^Bench press/ })).not.toBeInTheDocument()
    expect(
      within(list).getByRole('button', { name: /^Incline dumbbell press/ }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Kettlebell' }))
    expect(screen.getByText('Nothing matches. Add it as a new exercise below.')).toBeInTheDocument()
  })

  it('asks for a name', async () => {
    renderSheet()
    fireEvent.submit(await screen.findByRole('form', { name: 'New exercise' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Give the exercise a name.')
  })

  it('names each row of filter chips', async () => {
    renderSheet()
    expect(await screen.findByRole('group', { name: 'Muscle group' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Equipment' })).toBeInTheDocument()
    expect(screen.getByText('Muscle group', { selector: 'legend' })).toBeVisible()
  })

  it('adds a new exercise measured in time held', async () => {
    const { onPick } = renderSheet()
    const form = await screen.findByRole('form', { name: 'New exercise' })
    fireEvent.change(within(form).getByLabelText('Name'), { target: { value: 'Hollow hold' } })
    fireEvent.change(within(form).getByLabelText('Muscle group'), { target: { value: 'core' } })
    fireEvent.change(within(form).getByLabelText('Measured in'), { target: { value: 'time' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Add new exercise' }))
    await vi.waitFor(() =>
      expect(onPick).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Hollow hold', measure: 'time' }),
      ),
    )
  })

  it('marks timed exercises in the list', async () => {
    renderSheet()
    const list = await screen.findByRole('list', { name: 'Exercises' })
    expect(within(list).getByText('Core · Bodyweight · Timed')).toBeInTheDocument()
    expect(
      within(list).getByText('Core · Bodyweight · Timed · from the library'),
    ).toBeInTheDocument()
  })
})
