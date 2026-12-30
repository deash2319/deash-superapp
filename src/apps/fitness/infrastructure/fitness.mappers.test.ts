import { describe, expect, it } from 'vitest'
import {
  fromBodyWeight,
  fromCardioEntry,
  fromExercise,
  fromInjury,
  fromLiftSet,
  fromRepMax,
  fromRoutine,
  fromWorkout,
  toBodyWeight,
  toCardioEntry,
  toExercise,
  toInjury,
  toLiftSet,
  toRepMax,
  toRoutine,
  toWorkout,
} from './fitness.mappers'
import { createFitnessMocks } from './fitness.mocks'

const NOW = new Date(2026, 11, 12, 18, 30)
const HOUSEHOLD = 'household-1'
const mocks = createFitnessMocks(NOW)

/** What PostgREST sends back: JSON, so Dates become strings and numbers may be strings. */
const viaJson = <T>(row: T): unknown => JSON.parse(JSON.stringify(row))

describe('fitness mappers', () => {
  it('turn every sample row into a database row and back unchanged', () => {
    const roundTrip = <T>(
      rows: T[] | undefined,
      from: (row: T, householdId: string) => object,
      to: (row: unknown) => T,
    ) => {
      expect(rows?.length).toBeGreaterThan(0)
      for (const row of rows ?? []) expect(to(viaJson(from(row, HOUSEHOLD)))).toEqual(row)
    }
    roundTrip(mocks.exercises, fromExercise, toExercise)
    roundTrip(mocks.workouts, fromWorkout, toWorkout)
    roundTrip(mocks.liftSets, fromLiftSet, toLiftSet)
    roundTrip(mocks.cardioEntries, fromCardioEntry, toCardioEntry)
    roundTrip(mocks.repMaxes, fromRepMax, toRepMax)
    roundTrip(mocks.injuries, fromInjury, toInjury)
    roundTrip(mocks.bodyWeights, fromBodyWeight, toBodyWeight)
  })

  it('keep the seconds of a hold, and read older rows as weight and reps', () => {
    const base = mocks.liftSets?.[0]
    expect(base).toBeDefined()
    const hold = { ...base!, reps: 0, weightKg: 0, durationSeconds: 45 }
    expect(toLiftSet(viaJson(fromLiftSet(hold, HOUSEHOLD)))).toEqual(hold)
    const older: Record<string, unknown> = { ...fromLiftSet(base!, HOUSEHOLD) }
    delete older.duration_seconds
    expect(toLiftSet(viaJson(older))).not.toHaveProperty('durationSeconds')
    const olderExercise: Record<string, unknown> = {
      ...fromExercise(mocks.exercises![0]!, HOUSEHOLD),
    }
    delete olderExercise.measure
    expect(toExercise(viaJson(olderExercise))).not.toHaveProperty('measure')
  })

  it('keep how a cardio session went, and read older rows without it', () => {
    const base = mocks.cardioEntries![0]!
    const dance = {
      ...base,
      activity: 'dance' as const,
      distanceMeters: null,
      intensity: 'hard' as const,
      danceStyle: 'class' as const,
      activePercent: 60,
    }
    expect(toCardioEntry(viaJson(fromCardioEntry(dance, HOUSEHOLD)))).toEqual(dance)
    const older = { ...fromCardioEntry(base, HOUSEHOLD), intensity: null }
    expect(toCardioEntry(viaJson(older))).not.toHaveProperty('intensity')
  })

  it('keep how hard a set was, and read older rows without it', () => {
    const base = mocks.liftSets![0]!
    const hard = { ...base, effort: 'hard' as const }
    expect(toLiftSet(viaJson(fromLiftSet(hard, HOUSEHOLD)))).toEqual(hard)
    expect(toLiftSet(viaJson(fromLiftSet(base, HOUSEHOLD)))).not.toHaveProperty('effort')
  })

  it('stamp every row with the household', () => {
    const [exercise] = mocks.exercises ?? []
    expect(exercise && fromExercise(exercise, HOUSEHOLD)).toMatchObject({
      household_id: HOUSEHOLD,
      step_kg: exercise?.stepKg,
      loaded_areas: exercise?.loadedAreas,
    })
  })

  it('keep calories as two columns that are both set or both empty', () => {
    const [workout] = mocks.workouts ?? []
    if (!workout) throw new Error('no sample workout')
    expect(fromWorkout({ ...workout, calories: null }, HOUSEHOLD)).toMatchObject({
      calories_kcal: null,
      calories_source: null,
    })
    expect(
      fromWorkout({ ...workout, calories: { kcal: 300, source: 'ai' } }, HOUSEHOLD),
    ).toMatchObject({ calories_kcal: 300, calories_source: 'ai' })
  })

  it('read numbers that Postgres sends as strings', () => {
    expect(
      toBodyWeight({ id: 'w', person_id: 'p', measured_on: '2026-12-01', weight_kg: '72.50' }),
    ).toEqual({ id: 'w', personId: 'p', measuredOn: '2026-12-01', weightKg: 72.5 })
  })

  it('refuse a row that does not fit, instead of passing it on', () => {
    expect(() =>
      toInjury({
        id: 'i',
        person_id: 'p',
        area: 'tail',
        side: 'left',
        level: 'avoid',
        note: '',
        started_on: '2026-12-01',
        healed_on: null,
      }),
    ).toThrow()
  })

  it('split a routine into its three tables and put it back together in order', () => {
    const [routine] = mocks.routines ?? []
    if (!routine) throw new Error('no sample routine')
    const rows = fromRoutine(routine, HOUSEHOLD)
    expect(rows.days.map((day) => day.position)).toEqual(routine.days.map((_, index) => index))
    expect(rows.exercises).toHaveLength(routine.days.flatMap((day) => day.exercises).length)

    // Shuffled, as a database may return them, plus a day from another routine.
    const days = [...rows.days].reverse().map(viaJson)
    const exercises = [...rows.exercises].reverse().map(viaJson)
    const other = { id: 'other-day', routine_id: 'other', position: 0, name: 'Other' }
    expect(toRoutine(viaJson(rows.routine), [...days, other], exercises)).toEqual(routine)
  })
})
