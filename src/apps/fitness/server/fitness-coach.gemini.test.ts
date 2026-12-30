import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateObject } from '@/integrations/ai/ai'
import {
  CALORIES_SYSTEM,
  FORM_SYSTEM,
  geminiCoach,
  ROUTINE_SYSTEM,
  TODAY_SYSTEM,
  tidyCalories,
  tidyRoutine,
  tidyTips,
} from './fitness-coach.gemini'

vi.mock('@/integrations/ai/ai', () => ({ generateObject: vi.fn() }))

const ROUTINE_ASK = {
  request: { goal: 'strength' as const, daysPerWeek: 2, minutesPerSession: 60, note: '' },
  lifts: [
    {
      exerciseKey: 'bench_press',
      name: 'Bench press',
      muscleGroup: 'chest' as const,
      loadedAreas: ['shoulder' as const],
      known: true,
      isHold: false,
      max: { reps: 3, weightKg: 70 },
    },
  ],
  injuries: [{ area: 'knee' as const, side: 'left' as const, level: 'avoid' as const }],
  body: { trained: [], feelings: null },
}

const AI_ROUTINE = {
  name: '  Upper lower ',
  summary: 'Heavy first.',
  days: [
    {
      name: '',
      exercises: [
        {
          exerciseKey: 'bench_press',
          sets: 12,
          repsLow: 8,
          repsHigh: 5.4,
          percentOfMax: 120,
          restSeconds: 10,
          note: ' Pause on the chest. ',
        },
      ],
    },
    { name: 'Empty', exercises: [] },
  ],
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('tidyRoutine', () => {
  it('brings numbers into range, orders reps and drops empty days', () => {
    expect(tidyRoutine(AI_ROUTINE)).toEqual({
      name: 'Upper lower',
      summary: 'Heavy first.',
      days: [
        {
          name: 'Day 1',
          exercises: [
            {
              exerciseKey: 'bench_press',
              sets: 8,
              repsLow: 5,
              repsHigh: 8,
              percentOfMax: 100,
              restSeconds: 30,
              note: 'Pause on the chest.',
            },
          ],
        },
      ],
    })
  })

  it('fills a missing name and summary', () => {
    const tidy = tidyRoutine({ ...AI_ROUTINE, name: ' ', summary: '' })
    expect([tidy.name, tidy.summary]).toEqual(['Coach routine', 'A routine from the coach.'])
  })
})

describe('tidyTips and tidyCalories', () => {
  it('trims lines, drops blanks and keeps the limits', () => {
    expect(
      tidyTips({
        cues: [' Brace ', '', 'a', 'b', 'c', 'd', 'e', 'f'],
        mistakes: [],
        injuryNotes: [' '],
      }),
    ).toEqual({ cues: ['Brace', 'a', 'b', 'c', 'd', 'e'], mistakes: [], injuryNotes: [] })
  })

  it('rounds and caps the calorie figure', () => {
    expect(tidyCalories({ kcal: 412.6, note: ' Mostly pressing. ' })).toEqual({
      kcal: 413,
      note: 'Mostly pressing.',
    })
    expect(tidyCalories({ kcal: -5, note: '' }).kcal).toBe(0)
    expect(tidyCalories({ kcal: 9000, note: '' }).kcal).toBe(5000)
  })
})

describe('geminiCoach', () => {
  it('asks for a routine with its own task and system prompt, and checks the reply', async () => {
    vi.mocked(generateObject).mockResolvedValue({ ok: true, value: AI_ROUTINE } as never)
    const result = await geminiCoach.draftRoutine(ROUTINE_ASK)
    expect(result.ok && result.value.days[0]?.exercises[0]?.percentOfMax).toBe(100)
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(request?.task).toBe('fitness-routine')
    expect(request?.system).toBe(ROUTINE_SYSTEM)
    expect(request?.messages[0]?.text).toContain('"exerciseKey":"bench_press"')
  })

  it('fails when the tidied routine is still not usable', async () => {
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { ...AI_ROUTINE, days: [] },
    } as never)
    expect(await geminiCoach.draftRoutine(ROUTINE_ASK)).toEqual({
      ok: false,
      error: 'coach-failed',
    })
  })

  it('asks for form tips and calories with their own prompts', async () => {
    vi.mocked(generateObject).mockResolvedValueOnce({
      ok: true,
      value: { cues: ['Brace'], mistakes: [], injuryNotes: [] },
    } as never)
    vi.mocked(generateObject).mockResolvedValueOnce({
      ok: true,
      value: { kcal: 300, note: 'Steady.' },
    } as never)
    expect(
      await geminiCoach.formTips({ exerciseName: 'Squat', loadedAreas: ['knee'], injuries: [] }),
    ).toEqual({ ok: true, value: { cues: ['Brace'], mistakes: [], injuryNotes: [] } })
    expect(
      await geminiCoach.estimateCalories({
        kind: 'lift',
        minutes: 60,
        bodyWeightKg: null,
        lifts: [],
        cardio: [],
      }),
    ).toEqual({ ok: true, value: { kcal: 300, note: 'Steady.' } })
    const calls = vi
      .mocked(generateObject)
      .mock.calls.map(([request]) => [request.task, request.system])
    expect(calls).toEqual([
      ['fitness-form', FORM_SYSTEM],
      ['fitness-calories', CALORIES_SYSTEM],
    ])
  })

  it('asks for active calories, with guidance only for the cardio that was done', async () => {
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { kcal: 170, note: '' },
    } as never)
    await geminiCoach.estimateCalories({
      kind: 'cardio',
      minutes: 60,
      bodyWeightKg: 60,
      lifts: [],
      cardio: [
        {
          activity: 'dance',
          durationSeconds: 3600,
          distanceMeters: null,
          kmPerHour: null,
          avgHeartRate: null,
          intensity: 'hard',
          danceStyle: 'cypher',
          dancingPercent: 30,
        },
      ],
    })
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(CALORIES_SYSTEM).toContain('ACTIVE calories')
    expect(request?.system).toContain('dancingPercent')
    expect(request?.system).not.toContain('swim')
    expect(request?.messages[0]?.text).toContain('"dancingPercent":30')
  })

  it('tells the coach about warm-ups, body weight and holds', () => {
    for (const word of ['warm-up', 'isBodyweight', 'heldSeconds', 'effortFrom'])
      expect(CALORIES_SYSTEM).toContain(word)
  })

  it.each([
    ['not-configured', 'coach-unavailable'],
    ['rate-limited', 'coach-busy'],
    ['blocked', 'coach-failed'],
    ['invalid-output', 'coach-failed'],
    ['failed', 'coach-failed'],
  ] as const)('turns a %s AI failure into %s', async (kind, error) => {
    vi.mocked(generateObject).mockResolvedValue({ ok: false, error: { kind } } as never)
    expect(
      await geminiCoach.formTips({ exerciseName: 'Squat', loadedAreas: [], injuries: [] }),
    ).toEqual({ ok: false, error })
  })

  it('tells the coach it is not a doctor', () => {
    for (const prompt of [ROUTINE_SYSTEM, FORM_SYSTEM]) expect(prompt).toContain('not a doctor')
  })

  it('asks for today with its own task and prompt, and answers with one day', async () => {
    const exercises = AI_ROUTINE.days[0]?.exercises ?? []
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { name: ' Push ', summary: 'Chest is freshest.', exercises },
    } as never)
    const result = await geminiCoach.planToday({
      request: { focus: 'push', minutes: 45, note: '' },
      lifts: ROUTINE_ASK.lifts,
      injuries: [],
      body: { trained: [], feelings: null },
      recent: [],
    })
    if (!result.ok) throw new Error(result.error)
    expect(result.value.days.map((day) => day.name)).toEqual(['Push'])
    expect(result.value.days[0]?.exercises[0]?.sets).toBe(8)
    const request = vi.mocked(generateObject).mock.lastCall?.[0]
    expect(request?.task).toBe('fitness-today')
    expect(request?.system).toBe(TODAY_SYSTEM)
  })
})
