import { describe, expect, it } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import type { FitnessSupabase } from './fitness-rows.supabase-repository'
import {
  createSupabaseRestAlertQueue,
  createSupabaseRestAlerts,
  toRestAlert,
} from './fitness-rest-alert.supabase-repository'

const NOW = new Date('2026-12-15T12:00:00Z')
const alert = {
  id: 'a1',
  personId: 'p1',
  workoutId: 'w1',
  exerciseName: 'Squat',
  dueAt: new Date('2026-12-15T12:01:30Z'),
}

describe('createSupabaseRestAlerts', () => {
  it('cancels the pending alert softly, then adds the new one in the household', async () => {
    const fake = createSupabaseFake()
    const alerts = createSupabaseRestAlerts(fake.client as unknown as FitnessSupabase, {
      householdId: 'h1',
      userId: 'p1',
      now: () => NOW,
    })
    await alerts.replace(alert)
    const [cancel, insert] = fake.queries
    expect(argsOf(cancel, 'update')).toEqual([
      { is_deleted: true, deleted_at: NOW.toISOString(), deleted_by: 'p1' },
    ])
    expect(argsOf(cancel, 'is')).toEqual(['sent_at', null])
    expect(argsOf(insert, 'insert')).toEqual([
      {
        id: 'a1',
        household_id: 'h1',
        person_id: 'p1',
        workout_id: 'w1',
        exercise_name: 'Squat',
        due_at: '2026-12-15T12:01:30.000Z',
      },
    ])
  })

  it('throws when the database refuses', async () => {
    const fake = createSupabaseFake({ 'fitness.rest_alerts': { error: { message: 'denied' } } })
    const alerts = createSupabaseRestAlerts(fake.client as unknown as FitnessSupabase, {
      householdId: 'h1',
      userId: 'p1',
    })
    await expect(alerts.cancel('p1')).rejects.toThrow('fitness.rest_alerts cancel failed: denied')
  })
})

describe('createSupabaseRestAlertQueue', () => {
  it('lists pending alerts due in the window', async () => {
    const row = {
      id: 'a1',
      person_id: 'p1',
      workout_id: 'w1',
      exercise_name: 'Squat',
      due_at: '2026-12-15T12:00:00Z',
    }
    const fake = createSupabaseFake({ 'fitness.rest_alerts': { data: [row] } })
    const queue = createSupabaseRestAlertQueue(fake.client)
    expect(await queue.listDue(new Date('2026-12-15T11:58:00Z'), NOW)).toEqual([toRestAlert(row)])
    expect(argsOf(fake.queries[0], 'lte')).toEqual(['due_at', NOW.toISOString()])
    expect(argsOf(fake.queries[0], 'gt')).toEqual(['due_at', '2026-12-15T11:58:00.000Z'])
  })

  it('claims an alert only while it is unsent', async () => {
    const fake = createSupabaseFake({ 'fitness.rest_alerts': { data: [{ id: 'a1' }] } })
    expect(await createSupabaseRestAlertQueue(fake.client).claim('a1', NOW)).toBe(true)
    expect(argsOf(fake.queries[0], 'is')).toEqual(['sent_at', null])
    const none = createSupabaseFake({ 'fitness.rest_alerts': { data: [] } })
    expect(await createSupabaseRestAlertQueue(none.client).claim('a1', NOW)).toBe(false)
  })
})
