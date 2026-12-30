import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { exerciseFromLibrary } from '../../domain/fitness-exercise.entity'
import type { RoutineExercise } from '../../domain/fitness-routine.entity'
import { planLine, RoutineDays } from './fitness-routine-days.component'

const planned = (overrides: Partial<RoutineExercise> = {}): RoutineExercise => ({
  id: 'p1',
  exerciseId: 'e1',
  sets: 3,
  repsLow: 6,
  repsHigh: 8,
  targetKg: 57.5,
  restSeconds: 120,
  note: '',
  ...overrides,
})

describe('planLine', () => {
  it('describes sets, weight and rest', () => {
    expect(planLine(planned())).toBe('3 × 6–8 · 57.5 kg · 2 min rest')
  })

  it('handles a single rep count, no weight and odd rests', () => {
    expect(planLine(planned({ repsLow: 5, repsHigh: 5, targetKg: null, restSeconds: 75 }))).toBe(
      '3 × 5 · 75 s rest',
    )
  })
})

it('describes holds by their number, since time has no plan', () => {
  const plank = exerciseFromLibrary('plank', 'plank')
  expect(planLine(planned({ targetKg: null }), plank)).toBe('3 holds · 2 min rest')
  expect(planLine(planned({ targetKg: 10 }), plank)).toBe('3 holds · +10 kg · 2 min rest')
})

describe('RoutineDays', () => {
  it('lists each day with its lifts, notes and injury marks', () => {
    render(
      <RoutineDays
        days={[
          {
            id: 'd1',
            name: 'Upper',
            exercises: [
              planned({ exerciseId: 'bench', note: 'Pause on the chest.' }),
              planned({ id: 'p2', exerciseId: 'gone' }),
            ],
          },
        ]}
        exercises={[exerciseFromLibrary('bench_press', 'bench')]}
        injuries={[
          {
            id: 'i1',
            personId: 'p1',
            area: 'shoulder',
            side: 'left',
            level: 'careful',
            note: '',
            startedOn: '2026-11-01',
            healedOn: null,
          },
        ]}
      />,
    )
    const upper = screen.getByRole('region', { name: 'Upper' })
    expect(within(upper).getByText('Bench press')).toBeInTheDocument()
    expect(within(upper).getByText('Exercise')).toBeInTheDocument()
    expect(within(upper).getByText('Pause on the chest.')).toBeInTheDocument()
    expect(within(upper).getByText('Go easy: shoulder')).toBeInTheDocument()
  })
})
