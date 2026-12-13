import { describe, expect, it } from 'vitest'
import { exerciseDraftSchema } from '../domain/fitness-exercise.entity'
import { injuryDraftSchema } from '../domain/fitness-injury.entity'
import { routineWeek } from '../domain/fitness-routine.entity'
import { createFitnessMocks, MOCK_PERSON_ID } from './fitness.mocks'

const NOW = new Date(2026, 11, 12, 18, 30)

describe('createFitnessMocks', () => {
  const mocks = createFitnessMocks(NOW)

  it('is six weeks into the routine', () => {
    const [routine] = mocks.routines ?? []
    expect(routine && routineWeek(routine, NOW)).toBe(6)
  })

  it('has one open workout, today', () => {
    const open = (mocks.workouts ?? []).filter((w) => w.endedAt === null)
    expect(open.map((w) => w.id)).toEqual(['today'])
  })

  it('only points at exercises it includes', () => {
    const ids = new Set((mocks.exercises ?? []).map((e) => e.id))
    const used = [
      ...(mocks.liftSets ?? []).map((s) => s.exerciseId),
      ...(mocks.repMaxes ?? []).map((m) => m.exerciseId),
      ...(mocks.routines ?? []).flatMap((r) =>
        r.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)),
      ),
    ]
    expect(used.filter((id) => !ids.has(id))).toEqual([])
  })

  it('passes the same checks as real entries', () => {
    for (const exercise of mocks.exercises ?? []) {
      expect(exerciseDraftSchema.safeParse(exercise).success).toBe(true)
    }
    for (const injury of mocks.injuries ?? []) {
      expect(injuryDraftSchema.safeParse(injury).success).toBe(true)
      expect(injury.personId).toBe(MOCK_PERSON_ID)
    }
  })

  it('gives every row its own id', () => {
    const ids = [...(mocks.workouts ?? []), ...(mocks.liftSets ?? [])].map((row) => row.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
