import { describe, expect, it } from 'vitest'
import { describeSets, suggestWeight } from './fitness-progression.entity'
import type { LiftSet } from './fitness-workout.entity'

const set = (setNo: number, weightKg: number, reps: number): LiftSet => ({
  id: `s${setNo}`,
  workoutId: 'w1',
  exerciseId: 'bench',
  setNo,
  reps,
  weightKg,
  doneAt: new Date(2026, 11, 5),
})

const plan = { sets: 3, repsHigh: 8, targetKg: 55 }

describe('suggestWeight', () => {
  it('starts from the plan the first time', () => {
    expect(suggestWeight([], plan, 2.5)).toEqual({ weightKg: 55, reason: 'first' })
  })

  it('adds a step once every set reached the top of the range', () => {
    expect(suggestWeight([set(1, 60, 8), set(2, 60, 8), set(3, 60, 9)], plan, 2.5)).toEqual({
      weightKg: 62.5,
      reason: 'up',
    })
  })

  it('stays when a set fell short', () => {
    expect(suggestWeight([set(1, 60, 8), set(2, 60, 8), set(3, 60, 7)], plan, 2.5)).toEqual({
      weightKg: 60,
      reason: 'same',
    })
  })

  it('stays when fewer sets than planned were done at the working weight', () => {
    expect(suggestWeight([set(1, 50, 10), set(2, 60, 8), set(3, 60, 8)], plan, 2.5).reason).toBe(
      'same',
    )
  })
})

describe('describeSets', () => {
  it('writes one weight once', () => {
    expect(describeSets([set(2, 60, 8), set(1, 60, 8), set(3, 60, 7)])).toBe('60 kg × 8, 8, 7')
  })

  it('writes each weight when they differ', () => {
    expect(describeSets([set(1, 60, 8), set(2, 62.5, 6)])).toBe('60 kg × 8, 62.5 kg × 6')
  })

  it('is empty with no sets', () => {
    expect(describeSets([])).toBe('')
  })
})
