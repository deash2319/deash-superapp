import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { RoutineExercise } from '../../domain/fitness-routine.entity'
import { FitnessStore } from '../components/fitness-store.component'
import { FitnessPlanScreen, planLine } from './fitness-plan.screen'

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

const renderPlan = (start: 'sample' | 'empty' = 'sample') =>
  render(
    <FitnessStore start={start}>
      <FitnessPlanScreen />
    </FitnessStore>,
  )

describe('FitnessPlanScreen', () => {
  it('shows the routine day by day', async () => {
    renderPlan()
    expect(await screen.findByRole('heading', { name: 'Push, pull, legs' })).toBeInTheDocument()
    expect(screen.getByText(/Get stronger · 3 days a week · Week 6/)).toBeInTheDocument()
    const push = screen.getByRole('region', { name: 'Push day' })
    expect(within(push).getByText('Bench press')).toBeInTheDocument()
    expect(within(push).getAllByText('Go easy: shoulder').length).toBeGreaterThan(0)
    expect(screen.getByRole('region', { name: 'Leg day' })).toBeInTheDocument()
  })

  it('says it is not medical advice', async () => {
    renderPlan()
    expect(await screen.findByText(/not medical advice/)).toBeInTheDocument()
  })

  it('explains what happens with no routine', async () => {
    renderPlan('empty')
    expect(await screen.findByText('No routine yet')).toBeInTheDocument()
  })
})
