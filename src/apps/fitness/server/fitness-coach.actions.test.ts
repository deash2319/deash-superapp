import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { draftRoutineAction, estimateCaloriesAction, formTipsAction } from './fitness-coach.actions'
import { geminiCoach } from './fitness-coach.gemini'

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('./fitness-coach.gemini', () => ({
  geminiCoach: {
    draftRoutine: vi.fn(async () => ({ ok: false, error: 'coach-busy' })),
    formTips: vi.fn(async () => ({
      ok: true,
      value: { cues: ['Brace'], mistakes: [], injuryNotes: [] },
    })),
    estimateCalories: vi.fn(async () => ({ ok: true, value: { kcal: 300, note: '' } })),
  },
}))

const signIn = (claims: object | null) => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: claims ? { claims } : null }) },
  } as never)
}

const ROUTINE_ASK = {
  request: { goal: 'strength' as const, daysPerWeek: 3, minutesPerSession: 60, note: '' },
  lifts: [{ exerciseKey: 'squat', name: 'Back squat', loadedAreas: ['knee' as const], max: null }],
  injuries: [{ area: 'knee' as const, side: 'left' as const, level: 'careful' as const }],
}

beforeEach(() => {
  vi.clearAllMocks()
  signIn({ sub: 'user-1' })
})

describe('fitness coach actions', () => {
  it('passes a checked ask to the coach with anything extra removed', async () => {
    const withNote = {
      ...ROUTINE_ASK,
      injuries: [{ ...ROUTINE_ASK.injuries[0], note: 'private' }],
    }
    expect(await draftRoutineAction(withNote as never)).toEqual({ ok: false, error: 'coach-busy' })
    expect(vi.mocked(geminiCoach.draftRoutine).mock.calls[0]?.[0]).toEqual(ROUTINE_ASK)
  })

  it('answers form tips and calories', async () => {
    expect(
      await formTipsAction({ exerciseName: 'Back squat', loadedAreas: ['knee'], injuries: [] }),
    ).toMatchObject({ ok: true })
    expect(
      await estimateCaloriesAction({
        kind: 'cardio',
        minutes: 20,
        bodyWeightKg: 72,
        lifts: [],
        cardio: [
          { activity: 'run', durationSeconds: 1200, distanceMeters: 3000, avgHeartRate: null },
        ],
      }),
    ).toEqual({ ok: true, value: { kcal: 300, note: '' } })
  })

  it('refuses when nobody is signed in, without calling the coach', async () => {
    signIn(null)
    expect(await draftRoutineAction(ROUTINE_ASK)).toEqual({
      ok: false,
      error: 'coach-unavailable',
    })
    vi.mocked(supabaseEnv).mockReturnValue(null as never)
    expect(
      await formTipsAction({ exerciseName: 'Back squat', loadedAreas: [], injuries: [] }),
    ).toEqual({ ok: false, error: 'coach-unavailable' })
    expect(geminiCoach.draftRoutine).not.toHaveBeenCalled()
    expect(geminiCoach.formTips).not.toHaveBeenCalled()
  })

  it('refuses an ask it was not built for', async () => {
    expect(await draftRoutineAction({ ...ROUTINE_ASK, lifts: [] })).toEqual({
      ok: false,
      error: 'coach-failed',
    })
    expect(
      await estimateCaloriesAction({
        kind: 'lift',
        minutes: 0,
        bodyWeightKg: null,
        lifts: [],
        cardio: [],
      }),
    ).toEqual({ ok: false, error: 'coach-failed' })
    expect(geminiCoach.draftRoutine).not.toHaveBeenCalled()
  })
})
