import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Workout } from '../../domain/fitness-workout.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessStore } from './fitness-store.component'
import { WorkoutSheet } from './fitness-workout-sheet.component'

/** Opens the sheet on the sample workout with the given id, re-read from the store each render. */
const Harness = ({ workoutId }: { workoutId: string }) => {
  const { data } = useFitnessStore()
  const [isOpen, setIsOpen] = useState(true)
  const workout: Workout | null = isOpen
    ? (data.workouts.find((w) => w.id === workoutId) ?? null)
    : null
  return (
    <>
      <WorkoutSheet workout={workout} onClose={() => setIsOpen(false)} />
      <p>{isOpen ? 'open' : 'closed'}</p>
    </>
  )
}

const renderSheet = (workoutId: string) =>
  render(
    <FitnessStore start="sample">
      <Harness workoutId={workoutId} />
    </FitnessStore>,
  )

describe('WorkoutSheet', () => {
  it('shows a run with its pace and estimated calories', async () => {
    renderSheet('run-1')
    const dialog = await screen.findByRole('dialog', { name: 'Run' })
    expect(within(dialog).getByText(/3 km · 6:43 \/km/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Calories (estimated)')).toHaveValue('216')
  })

  it('saves calories the person enters', async () => {
    renderSheet('run-1')
    const dialog = await screen.findByRole('dialog', { name: 'Run' })
    fireEvent.change(within(dialog).getByLabelText('Calories (estimated)'), {
      target: { value: '250' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByLabelText('Calories (entered by you)')).toHaveValue('250')
  })

  it('refuses calories that are not whole numbers', async () => {
    renderSheet('run-1')
    const dialog = await screen.findByRole('dialog', { name: 'Run' })
    fireEvent.change(within(dialog).getByLabelText('Calories (estimated)'), {
      target: { value: '12.5' },
    })
    fireEvent.submit(within(dialog).getByRole('form', { name: 'Calories' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('whole calories')
  })

  it('deletes the workout after asking', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderSheet('run-1')
    const dialog = await screen.findByRole('dialog', { name: 'Run' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete workout' }))
    expect(await screen.findByText('closed')).toBeInTheDocument()
  })
})
