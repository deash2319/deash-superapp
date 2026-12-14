import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { createMemoryFitnessRepositories } from '../application/fitness-rows.memory-repository'
import {
  createSupabaseFitnessRepositories,
  findHouseholdId,
} from '../infrastructure/fitness-rows.supabase-repository'
import { geminiCoach } from './fitness-coach.gemini'
import {
  addExerciseAction,
  deleteSetAction,
  draftRoutineAction,
  finishWorkoutAction,
  getOverviewAction,
  logBodyWeightAction,
  logSetAction,
  saveRoutineAction,
  startWorkoutAction,
} from './fitness.actions'

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('../infrastructure/fitness-rows.supabase-repository', () => ({
  createSupabaseFitnessRepositories: vi.fn(),
  findHouseholdId: vi.fn(),
}))
vi.mock('./fitness-coach.gemini', () => ({
  geminiCoach: {
    draftRoutine: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
    formTips: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
    estimateCalories: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
  },
}))

const USER_ID = '11111111-1111-4111-8111-111111111111'
const HOUSEHOLD_ID = '22222222-2222-4222-8222-222222222222'

const signIn = (claims: object | null) => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' })
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: claims ? { claims } : null }) },
  } as never)
}

const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: string }) => {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`)
  return result.value
}

beforeEach(() => {
  vi.clearAllMocks()
  signIn({ sub: USER_ID })
  vi.mocked(findHouseholdId).mockResolvedValue(HOUSEHOLD_ID)
  vi.mocked(createSupabaseFitnessRepositories).mockReturnValue(createMemoryFitnessRepositories())
})

describe('who may use the fitness actions', () => {
  it('says signed out when Supabase is not set up', async () => {
    vi.mocked(supabaseEnv).mockReturnValue(null)
    expect(await getOverviewAction()).toEqual({ ok: false, error: 'signed-out' })
  })

  it('says signed out when nobody is signed in', async () => {
    signIn(null)
    expect(await logBodyWeightAction({ measuredOn: '2026-12-14', weightKg: 72 })).toEqual({
      ok: false,
      error: 'signed-out',
    })
  })

  it('says signed out when the person is in no household', async () => {
    vi.mocked(findHouseholdId).mockResolvedValue(null)
    expect(await getOverviewAction()).toEqual({ ok: false, error: 'signed-out' })
  })

  it('refuses bad input before touching the database', async () => {
    expect(await logBodyWeightAction({ measuredOn: 'soon', weightKg: 72 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await deleteSetAction('not-an-id')).toEqual({ ok: false, error: 'invalid-input' })
    expect(createClient).not.toHaveBeenCalled()
  })

  it('builds the repositories for the signed-in person and their household', async () => {
    await getOverviewAction()
    expect(createSupabaseFitnessRepositories).toHaveBeenCalledWith(expect.anything(), {
      householdId: HOUSEHOLD_ID,
      userId: USER_ID,
    })
    expect(findHouseholdId).toHaveBeenCalledWith(expect.anything(), USER_ID)
  })
})

describe('a workout through the actions', () => {
  it('saves and reads back as the signed-in person', async () => {
    const repositories = createMemoryFitnessRepositories()
    vi.mocked(createSupabaseFitnessRepositories).mockReturnValue(repositories)

    const weight = unwrap(await logBodyWeightAction({ measuredOn: '2026-12-14', weightKg: 72 }))
    expect(weight.personId).toBe(USER_ID)

    const exercise = unwrap(await addExerciseAction({ libraryKey: 'squat' }))
    const workout = unwrap(await startWorkoutAction({ name: 'Legs', routineDayId: null }))
    const lift = { workoutId: workout.id, exerciseId: exercise.id, reps: 5, weightKg: 80 }
    const set = unwrap(await logSetAction(lift))
    expect(set.reps).toBe(5)
    unwrap(await finishWorkoutAction(workout.id))

    const overview = unwrap(await getOverviewAction())
    expect(overview.workouts.map((w) => w.id)).toContain(workout.id)
    expect(overview.bodyWeights).toEqual([weight])
  })
})

describe('the coach through the actions', () => {
  it('runs on the server with Gemini', async () => {
    unwrap(await addExerciseAction({ libraryKey: 'squat' }))
    expect(
      await draftRoutineAction({
        goal: 'strength',
        daysPerWeek: 3,
        minutesPerSession: 60,
        note: '',
      }),
    ).toEqual({ ok: false, error: 'coach-busy' })
    expect(geminiCoach.draftRoutine).toHaveBeenCalled()
  })

  it('checks a routine before saving it', async () => {
    expect(await saveRoutineAction({ id: 'x' })).toEqual({ ok: false, error: 'invalid-input' })
  })
})
