import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { createMemoryFitnessRepositories } from '../application/fitness-rows.memory-repository'
import { createSupabaseFitnessRepositories } from '../infrastructure/fitness-rows.supabase-repository'
import { geminiCoach } from './fitness-coach.gemini'
import {
  addExerciseAction,
  deleteSetAction,
  deleteWorkoutAction,
  draftRoutineAction,
  draftTodayAction,
  finishWorkoutAction,
  getOverviewAction,
  logBodyWeightAction,
  logSetAction,
  restoreWorkoutAction,
  reviseCardioAction,
  reviseLiftingAction,
  saveRoutineAction,
  startTodayAction,
  startWorkoutAction,
} from './fitness.actions'

vi.mock('@/lib/time-zone/phone-time-zone', () => ({
  getPhoneTimeZone: async () => 'Asia/Singapore',
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('../infrastructure/fitness-rows.supabase-repository', () => ({
  createSupabaseFitnessRepositories: vi.fn(),
}))
vi.mock('./fitness-coach.gemini', () => ({
  geminiCoach: {
    draftRoutine: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
    planToday: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
    formTips: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
    estimateCalories: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
  },
}))

const USER_ID = '11111111-1111-4111-8111-111111111111'
const HOUSEHOLD_ID = '22222222-2222-4222-8222-222222222222'

const CLIENT = { name: 'the person’s own client' }

/** The shared viewer (ADR-0015): who is signed in, their household and their own client. */
const signIn = (claims: { sub: string } | null) => {
  vi.mocked(getViewer).mockResolvedValue(
    claims
      ? ({
          ok: true,
          value: { client: CLIENT, userId: claims.sub, householdId: HOUSEHOLD_ID },
        } as never)
      : { ok: false, error: 'signed-out' },
  )
}

const unwrap = <T>(result: { ok: true; value: T } | { ok: false; error: string }) => {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`)
  return result.value
}

beforeEach(() => {
  vi.clearAllMocks()
  signIn({ sub: USER_ID })
  vi.mocked(createSupabaseFitnessRepositories).mockReturnValue(createMemoryFitnessRepositories())
})

describe('who may use the fitness actions', () => {
  it('says signed out when nobody is signed in', async () => {
    signIn(null)
    expect(await logBodyWeightAction({ measuredOn: '2026-12-14', weightKg: 72 })).toEqual({
      ok: false,
      error: 'signed-out',
    })
  })

  it('says signed out when the person is in no household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    expect(await getOverviewAction()).toEqual({ ok: false, error: 'signed-out' })
  })

  it('refuses bad input before touching the database', async () => {
    expect(await logBodyWeightAction({ measuredOn: 'soon', weightKg: 72 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await deleteSetAction('not-an-id')).toEqual({ ok: false, error: 'invalid-input' })
    expect(getViewer).not.toHaveBeenCalled()
  })

  it('builds the repositories for the signed-in person and their household', async () => {
    await getOverviewAction()
    expect(createSupabaseFitnessRepositories).toHaveBeenCalledWith(CLIENT, {
      householdId: HOUSEHOLD_ID,
      userId: USER_ID,
    })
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

describe('a finished workout through the actions', () => {
  it('is changed, deleted and brought back', async () => {
    const repositories = createMemoryFitnessRepositories()
    vi.mocked(createSupabaseFitnessRepositories).mockReturnValue(repositories)
    const exercise = unwrap(await addExerciseAction({ libraryKey: 'squat' }))
    const { id } = unwrap(await startWorkoutAction({ name: 'Legs', routineDayId: null }))
    const lift = { exerciseId: exercise.id, reps: 5, weightKg: 80 }
    const set = unwrap(await logSetAction({ ...lift, workoutId: id }))
    const finished = unwrap(await finishWorkoutAction(id))

    unwrap(
      await reviseLiftingAction({
        workoutId: id,
        name: 'Heavy legs',
        // A date can reach the server as text.
        startedAt: new Date(finished.startedAt.getTime() - 60_000).toISOString(),
        endedAt: finished.endedAt,
        sets: [{ ...lift, id: set.id, reps: 6 }],
        removedSetIds: [],
      }),
    )
    expect((await repositories.liftSets.findById(set.id))?.reps).toBe(6)

    const deleted = unwrap(await deleteWorkoutAction(id))
    unwrap(await restoreWorkoutAction(deleted))
    expect((await repositories.workouts.findById(id))?.name).toBe('Heavy legs')
  })

  it('refuses a change that does not look right', async () => {
    const refused = { ok: false, error: 'invalid-input' }
    expect(await reviseLiftingAction({ workoutId: 'w' })).toEqual(refused)
    expect(await reviseCardioAction({ workoutId: 'w' })).toEqual(refused)
    expect(await restoreWorkoutAction({ workoutId: 'w' })).toEqual(refused)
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

  it('plans a workout for today, and checks one before starting it', async () => {
    expect(await draftTodayAction({ focus: 'legs', minutes: 45, note: '' })).toEqual({
      ok: false,
      error: 'coach-busy',
    })
    expect(geminiCoach.planToday).toHaveBeenCalled()
    const refused = { ok: false, error: 'invalid-input' }
    expect(await draftTodayAction({ focus: 'toes', minutes: 45, note: '' })).toEqual(refused)
    expect(await startTodayAction({ id: 'x' })).toEqual(refused)
  })

  it('checks a routine before saving it', async () => {
    expect(await saveRoutineAction({ id: 'x' })).toEqual({ ok: false, error: 'invalid-input' })
  })
})
