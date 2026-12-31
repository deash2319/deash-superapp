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

describe('suggestWeight for many more reps than last time', () => {
  const tens = { sets: 3, repsLow: 8, repsHigh: 10, targetKg: null }

  it('drops the weight after a heavy day, rounded down', () => {
    // 90 kg for 3 is about 99 kg for 1, and about 74 for 10.
    expect(suggestWeight([set(1, 60, 5), set(2, 90, 3)], tens, 2.5)).toEqual({
      weightKg: 72.5,
      reason: 'more-reps',
    })
    expect(suggestWeight([set(1, 90, 3)], tens, 2.5, 'injury').weightKg).toBe(72.5)
  })

  it('keeps the weight when the reps are close, or nothing was planned', () => {
    expect(suggestWeight([set(1, 60, 6)], tens, 2.5)).toEqual({ weightKg: 60, reason: 'same' })
    expect(suggestWeight([set(1, 90, 3)], plan, 2.5).weightKg).toBe(90)
  })
})

describe('suggestWeight around an injury', () => {
  const earned = [set(1, 60, 8), set(2, 60, 8), set(3, 60, 8)]
  it('never says to go up on a lift that loads an injured area', () => {
    expect(suggestWeight(earned, plan, 2.5, 'injury')).toEqual({ weightKg: 60, reason: 'injury' })
    expect(suggestWeight(earned, plan, 2.5, 'sore')).toEqual({ weightKg: 60, reason: 'sore' })
    expect(suggestWeight([], plan, 2.5, 'injury')).toEqual({ weightKg: 55, reason: 'first' })
  })
})

describe('describeSets', () => {
  it('writes one weight once', () => {
    expect(describeSets([set(2, 60, 8), set(1, 60, 8), set(3, 60, 7)])).toBe('60 kg × 8, 8, 7')
  })

  it('writes each weight when they differ', () => {
    expect(describeSets([set(1, 60, 8), set(2, 62.5, 6)])).toBe('60 kg × 8, 62.5 kg × 6')
  })

  it('writes bodyweight sets as reps, with any added weight', () => {
    expect(describeSets([set(1, 0, 10), set(2, 0, 8)], true)).toBe('10, 8 reps')
    expect(describeSets([set(1, 10, 6), set(2, 10, 5)], true)).toBe('+10 kg × 6, 5')
    expect(describeSets([set(1, 0, 10), set(2, 5, 6)], true)).toBe('10 reps, +5 kg × 6')
  })

  it('writes holds with any added weight', () => {
    const hold = (n: number, kg: number) => ({ ...set(n, kg, 0), durationSeconds: 45 })
    expect(describeSets([hold(1, 0), hold(2, 10)], true)).toBe('45 s, +10 kg · 45 s')
  })

  it('is empty with no sets', () => {
    expect(describeSets([])).toBe('')
  })
})
