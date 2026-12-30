import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { FitnessCoach } from '../../server/fitness.container'
import { CardioDone } from './fitness-cardio-done.component'
import { FitnessStore } from './fitness-store.component'

const coach: FitnessCoach = {
  draftRoutine: vi.fn(),
  planToday: vi.fn(),
  formTips: vi.fn(),
  estimateCalories: vi.fn(async () => ({
    ok: true as const,
    value: { kcal: 240, note: 'A steady 3 km.' },
  })),
}

it('shows the active calories and lets the coach work them out', async () => {
  const onDone = vi.fn()
  render(
    <FitnessStore start="sample" coach={coach}>
      <CardioDone workoutId="run-1" onDone={onDone} />
    </FitnessStore>,
  )
  expect(await screen.findByText('About 216 active kcal')).toBeInTheDocument()
  expect(screen.getByText(/Google may keep what is sent/)).toBeInTheDocument()
  expect(coach.estimateCalories).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Estimate with the coach' }))
  expect(await screen.findByText('About 240 active kcal')).toBeInTheDocument()
  expect(screen.getByText('Coach: A steady 3 km.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(onDone).toHaveBeenCalled()
})

it('asks for a body weight when there is no figure', async () => {
  render(
    <FitnessStore start="sample">
      <CardioDone workoutId="today" onDone={vi.fn()} />
    </FitnessStore>,
  )
  expect(await screen.findByText(/Add your body weight on Me/)).toBeInTheDocument()
})
