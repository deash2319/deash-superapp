import { describe, expect, it } from 'vitest'
import type { Workout } from '../domain/fitness-workout.entity'
import { createMemoryRestAlerts } from './fitness-rest-alert.memory-repository'
import { createMemoryFitnessRepositories } from './fitness-rows.memory-repository'
import { cancelRestAlert, scheduleRestAlert } from './fitness-schedule-rest-alert.use-case'

const NOW = new Date('2026-12-15T12:00:00Z')
const open: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date('2026-12-15T11:30:00Z'),
  endedAt: null,
  note: '',
  calories: null,
}

const setup = (workouts: Workout[] = [open], personId = 'p1') => {
  const restAlerts = createMemoryRestAlerts()
  const deps = {
    ...createMemoryFitnessRepositories({ workouts }),
    restAlerts,
    personId,
    newId: () => 'a1',
    now: () => NOW,
  }
  return { restAlerts, schedule: scheduleRestAlert(deps), cancel: cancelRestAlert(deps) }
}

describe('scheduleRestAlert', () => {
  it('asks for a push when the rest ends', async () => {
    const { restAlerts, schedule } = setup()
    const request = { workoutId: 'w1', exerciseName: ' Bench press ', seconds: 90 }
    expect(await schedule(request)).toEqual({ ok: true, value: null })
    expect(restAlerts.rows()).toMatchObject([
      { id: 'a1', exerciseName: 'Bench press', dueAt: new Date('2026-12-15T12:01:30Z') },
    ])
  })

  it('refuses a rest that is too short or too long', async () => {
    const { schedule } = setup()
    for (const seconds of [5, 16 * 60]) {
      expect(await schedule({ workoutId: 'w1', exerciseName: 'Squat', seconds })).toEqual({
        ok: false,
        error: 'invalid-input',
      })
    }
  })

  it("only works during the person's own open workout", async () => {
    const request = { workoutId: 'w1', exerciseName: 'Squat', seconds: 60 }
    expect(await setup([{ ...open, endedAt: NOW }]).schedule(request)).toEqual({
      ok: false,
      error: 'no-open-workout',
    })
    expect(await setup([open], 'p2').schedule(request)).toEqual({ ok: false, error: 'not-found' })
  })
})

describe('cancelRestAlert', () => {
  it('cancels the pending alert', async () => {
    const { restAlerts, schedule, cancel } = setup()
    await schedule({ workoutId: 'w1', exerciseName: 'Squat', seconds: 60 })
    expect(await cancel()).toEqual({ ok: true, value: null })
    expect(restAlerts.rows()[0]?.isDeleted).toBe(true)
  })
})
