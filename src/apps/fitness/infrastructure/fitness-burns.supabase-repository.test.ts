import { describe, expect, it, vi } from 'vitest'
import { argsOf, createSupabaseFake } from '../../../../test/supabase-fake'
import type { RestorableRows } from '../application/fitness-rows.repository'
import type { Workout } from '../domain/fitness-workout.entity'
import { burnOf, withPublishedBurns } from './fitness-burns.supabase-repository'
import type { FitnessSupabase } from './fitness-rows.supabase-repository'

const NOW = new Date('2026-12-15T13:00:00Z')
const workout: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date('2026-12-15T12:00:00Z'),
  endedAt: new Date('2026-12-15T12:55:00Z'),
  note: '',
  calories: { kcal: 320, source: 'formula' },
}

const inner = (): RestorableRows<Workout> => ({
  list: vi.fn(async () => []),
  findById: vi.fn(async () => null),
  save: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
  findDeleted: vi.fn(async () => null),
  restore: vi.fn(async () => {}),
})

const build = (answers = {}) => {
  const fake = createSupabaseFake(answers)
  const workouts = inner()
  const repo = withPublishedBurns(workouts, fake.client as unknown as FitnessSupabase, {
    householdId: 'h1',
    userId: 'p1',
    now: () => NOW,
  })
  return { fake, workouts, repo }
}

describe('burnOf', () => {
  it('is the calories of a finished workout, and nothing otherwise', () => {
    expect(burnOf(workout)).toEqual({ burnedAt: workout.endedAt, kcal: 320 })
    expect(burnOf({ ...workout, endedAt: null })).toBeNull()
    expect(burnOf({ ...workout, calories: null })).toBeNull()
  })
})

describe('withPublishedBurns', () => {
  it('saves the workout, then writes its burn for Macros, keyed by the workout', async () => {
    const { fake, workouts, repo } = build()
    await repo.save(workout)
    expect(workouts.save).toHaveBeenCalledWith(workout)
    const burn = fake.queries.find((query) => query.table === 'activity_burns')
    expect(burn?.schema).toBe('core')
    expect(argsOf(burn, 'upsert')).toEqual([
      [
        expect.objectContaining({
          id: 'w1',
          household_id: 'h1',
          person_id: 'p1',
          app_slug: 'fitness',
          burned_at: '2026-12-15T12:55:00.000Z',
          kcal: 320,
          is_deleted: false,
        }),
      ],
      { onConflict: 'id', defaultToNull: false },
    ])
  })

  it('takes the burn back when the workout loses its calories or is deleted', async () => {
    const { fake, repo, workouts } = build()
    await repo.save({ ...workout, calories: null })
    await repo.remove('w1')
    expect(workouts.remove).toHaveBeenCalledWith('w1')
    const updates = fake.queries.filter((query) => argsOf(query, 'update'))
    expect(updates).toHaveLength(2)
    expect(argsOf(updates[0], 'update')).toEqual([
      { is_deleted: true, deleted_at: NOW.toISOString(), deleted_by: 'p1' },
    ])
  })

  it('writes the burn again when a deleted workout is brought back', async () => {
    const { fake, repo, workouts } = build()
    vi.mocked(workouts.findById).mockResolvedValue(workout)
    await repo.restore('w1')
    expect(workouts.restore).toHaveBeenCalledWith('w1')
    expect(argsOf(fake.queries[0], 'upsert')?.[0]).toEqual([
      expect.objectContaining({ id: 'w1', kcal: 320, is_deleted: false }),
    ])
  })

  it('keeps the workout saved when the burn cannot be written', async () => {
    const { repo, workouts } = build({ 'core.activity_burns': { error: { message: 'down' } } })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(repo.save(workout)).resolves.toBeUndefined()
    expect(workouts.save).toHaveBeenCalled()
    expect(log).toHaveBeenCalledWith('core.activity_burns publish failed: down')
  })
})
