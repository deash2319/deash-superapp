import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { exerciseFromLibrary } from '../../domain/fitness-exercise.entity'
import type { SessionExercise } from '../../domain/fitness-session.entity'
import type { FitnessCoach } from '../../server/fitness.container'
import { FitnessStore } from './fitness-store.component'
import { ExerciseCard, suggestionText } from './fitness-exercise-card.component'

describe('suggestionText', () => {
  it('explains each kind of suggestion', () => {
    expect(suggestionText({ weightKg: 62.5, reason: 'up' }, 8)).toBe(
      'Try 62.5 kg: every set hit the top.',
    )
    expect(suggestionText({ weightKg: 60, reason: 'same' }, 8)).toBe(
      'Stay at 60 kg until every set hits 8.',
    )
    expect(suggestionText({ weightKg: 60, reason: 'same' }, null)).toBe('Stay at 60 kg.')
    expect(suggestionText({ weightKg: 40, reason: 'first' }, 8)).toBe('Start at 40 kg.')
    expect(suggestionText({ weightKg: null, reason: 'first' }, 8)).toBe('')
  })
})

const bench = exerciseFromLibrary('bench_press', 'ex-bench_press')

const entry: SessionExercise = {
  exerciseId: bench.id,
  plan: {
    id: 're1',
    exerciseId: bench.id,
    sets: 3,
    repsLow: 6,
    repsHigh: 8,
    targetKg: 60,
    restSeconds: 120,
    note: '',
  },
  done: [],
  last: [],
}

const renderCard = (onLogged = vi.fn(), coach?: FitnessCoach) => {
  render(
    <FitnessStore start="sample" coach={coach}>
      <ExerciseCard
        workoutId="today"
        entry={entry}
        exercise={bench}
        injuries={[]}
        onLogged={onLogged}
      />
    </FitnessStore>,
  )
  return onLogged
}

describe('ExerciseCard', () => {
  it('shows the plan, the starting weight and planned sets', async () => {
    renderCard()
    const card = await screen.findByRole('region', { name: 'Bench press' })
    expect(within(card).getByText('3 × 6–8')).toBeInTheDocument()
    expect(within(card).getByText('Start at 60 kg.')).toBeInTheDocument()
    expect(within(card).getByLabelText('Weight')).toHaveValue('60')
    expect(within(card).getByLabelText('Reps')).toHaveValue('8')
    expect(within(card).getAllByRole('listitem')).toHaveLength(3)
  })

  it('starts the rest timer with the planned rest when a set is logged', async () => {
    const onLogged = renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Log set 1 · 120 s rest' }))
    await vi.waitFor(() => expect(onLogged).toHaveBeenCalledWith(120))
  })

  it('opens the coach’s form tips for this lift', async () => {
    const coach: FitnessCoach = {
      draftRoutine: vi.fn(),
      formTips: vi.fn(async () => ({
        ok: true as const,
        value: { cues: ['Feet flat on the floor'], mistakes: [], injuryNotes: [] },
      })),
      estimateCalories: vi.fn(),
    }
    renderCard(vi.fn(), coach)
    fireEvent.click(await screen.findByRole('button', { name: 'Form tips' }))
    expect(await screen.findByText('Feet flat on the floor')).toBeInTheDocument()
    expect(vi.mocked(coach.formTips).mock.calls[0]?.[0].exerciseName).toBe('Bench press')
  })

  it('says when the coach has no tips', async () => {
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Form tips' }))
    expect(
      await screen.findByText('No tips this time. Close this and try again.'),
    ).toBeInTheDocument()
  })
})
