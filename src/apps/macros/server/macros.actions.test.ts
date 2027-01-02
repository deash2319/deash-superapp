import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { createMemoryBurnRepository } from '../application/macros-burn.memory-repository'
import { generateObject } from '@/integrations/ai/ai'
import { getViewer } from '@/lib/auth/viewer'
import { createMemoryDayMarkRepository } from '../application/macros-day-mark.memory-repository'
import { createMemoryFoodEntryRepository } from '../application/macros-food-entry.memory-repository'
import { createMemoryTargetRepository } from '../application/macros-target.memory-repository'
import {
  deleteFoodEntryAction,
  estimateMealAction,
  getMacrosOverviewAction,
  markDayAction,
  restoreFoodEntryAction,
  saveFoodEntryAction,
  saveTargetsAction,
} from './macros.actions'
import { createMacrosContainer, createSupabaseMacrosContainer } from './macros.container'

vi.mock('@/integrations/ai/ai', () => ({ generateObject: vi.fn() }))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('./macros.container', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./macros.container')>()),
  createSupabaseMacrosContainer: vi.fn(),
}))

const CLIENT = { name: 'own client' }

/** The shared viewer (ADR-0015): who is signed in, their household and their own client. */
const signIn = (claims: { sub: string } | null) => {
  vi.mocked(getViewer).mockResolvedValue(
    claims
      ? ({ ok: true, value: { client: CLIENT, userId: claims.sub, householdId: 'h1' } } as never)
      : { ok: false, error: 'signed-out' },
  )
}

const AI_ANSWER = {
  isFood: true,
  name: '  Chicken rice  ',
  items: [
    { name: 'Rice', grams: 250.4, calories: 310.4, kind: 'carbs', isDrink: false },
    { name: ' ', grams: 0, calories: 10, kind: 'plain', isDrink: false },
  ],
  calories: 610.4,
  proteinG: 30.04,
  carbsG: 72.26,
  fatG: 22,
  caloriesLow: 520.2,
  caloriesHigh: 700.7,
  confidence: 'medium' as const,
  checkTip: 'Was the rice a full plate?',
  foodBox: { x: 0, y: 0, width: 0, height: 0 },
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  signIn({ sub: 'user-1' })
})

describe('estimateMealAction', () => {
  it('asks Gemini on the server and tidies its numbers', async () => {
    vi.mocked(generateObject).mockResolvedValue({ ok: true, value: AI_ANSWER } as never)
    const result = await estimateMealAction({ text: 'chicken rice', photo: null })
    expect(result).toEqual({
      ok: true,
      value: {
        isFood: true,
        name: 'Chicken rice',
        items: [{ name: 'Rice', calories: 310, grams: 250, kind: 'carbs', servedIn: 'plate' }],
        nutrition: { calories: 610, proteinG: 30, carbsG: 72.3, fatG: 22 },
        caloriesLow: 520,
        caloriesHigh: 701,
        confidence: 'medium',
        checkTip: 'Was the rice a full plate?',
        foodBox: null,
      },
    })
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(request?.task).toBe('macros-estimate')
    expect(request?.messages).toEqual([{ role: 'user', text: 'chicken rice', images: [] }])
  })

  it('asks for each part with its weight, and for the hidden calories', async () => {
    vi.mocked(generateObject).mockResolvedValue({ ok: true, value: AI_ANSWER } as never)
    await estimateMealAction({ text: 'chicken rice', photo: null })
    const system = vi.mocked(generateObject).mock.calls[0]?.[0].system ?? ''
    expect(system).toContain('weight in grams')
    expect(system).toContain('hidden calories')
    expect(system).toContain('sum of the items')
  })

  it('asks for each part’s kind from the fixed list, and never for a colour', async () => {
    vi.mocked(generateObject).mockResolvedValue({ ok: true, value: AI_ANSWER } as never)
    await estimateMealAction({ text: 'chicken rice', photo: null })
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    for (const kind of ['carbs', 'protein', 'vegetables', 'fruit', 'dairy', 'sweets', 'plain'])
      expect(request?.system).toContain(kind)
    expect(request?.system).not.toMatch(/colou?r/i)
    const withKind = (kind: string) => ({
      ...AI_ANSWER,
      items: [{ ...AI_ANSWER.items[0], kind }],
    })
    expect(request?.schema.safeParse(withKind('fruit')).success).toBe(true)
    expect(request?.schema.safeParse(withKind('grain')).success).toBe(false)
  })

  it('asks only whether a part is a drink, and keeps the answer', async () => {
    const teh = { name: 'Teh', grams: 200, calories: 10, kind: 'plain', isDrink: true }
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { ...AI_ANSWER, items: [AI_ANSWER.items[0], teh] },
    } as never)
    const result = await estimateMealAction({ text: 'chicken rice, teh', photo: null })
    expect(result.ok && result.value.items.map(({ servedIn }) => servedIn)).toEqual([
      'plate',
      'cup',
    ])
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(request?.system).toContain('isDrink')
    expect(request?.system).not.toMatch(/servedIn|bowl for/)
  })

  it('leaves out a weight the model did not give', async () => {
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { ...AI_ANSWER, items: [{ name: 'Kopi', grams: 0, calories: 120 }] },
    } as never)
    const result = await estimateMealAction({ text: 'kopi', photo: null })
    expect(result).toMatchObject({ ok: true, value: { items: [{ name: 'Kopi', calories: 120 }] } })
    expect(result.ok && result.value.items[0]).not.toHaveProperty('grams')
  })

  it('passes on where the food is in the photo, for the thumbnail', async () => {
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { ...AI_ANSWER, foodBox: { x: 0.2, y: 0.25, width: 0.5, height: 1.4 } },
    } as never)
    const result = await estimateMealAction({ text: 'chicken rice', photo: null })
    expect(result).toMatchObject({
      ok: true,
      value: { foodBox: { x: 0.2, y: 0.25, width: 0.5, height: 0.75 } },
    })
  })

  it('sends a photo, with a prompt of its own when there are no words', async () => {
    vi.mocked(generateObject).mockResolvedValue({ ok: true, value: AI_ANSWER } as never)
    const photo = { mimeType: 'image/jpeg' as const, base64: 'abc' }
    await estimateMealAction({ text: '', photo })
    expect(vi.mocked(generateObject).mock.calls[0]?.[0].messages).toEqual([
      { role: 'user', text: 'Estimate the food in this photo.', images: [photo] },
    ])
  })

  it('says when the photo is not food', async () => {
    vi.mocked(generateObject).mockResolvedValue({
      ok: true,
      value: { ...AI_ANSWER, isFood: false },
    } as never)
    expect(await estimateMealAction({ text: 'a shoe', photo: null })).toEqual({
      ok: false,
      error: 'ai-unsure',
    })
  })

  it.each([
    ['not-configured', 'ai-not-configured'],
    ['rate-limited', 'ai-busy'],
    ['blocked', 'ai-unsure'],
    ['invalid-output', 'ai-failed'],
    ['failed', 'ai-failed'],
  ] as const)('turns a %s AI failure into %s', async (kind, error) => {
    vi.mocked(generateObject).mockResolvedValue({ ok: false, error: { kind } } as never)
    expect(await estimateMealAction({ text: 'laksa', photo: null })).toEqual({ ok: false, error })
  })

  it('refuses when nobody is signed in, without calling the AI', async () => {
    signIn(null)
    expect(await estimateMealAction({ text: 'laksa', photo: null })).toEqual({
      ok: false,
      error: 'signed-out',
    })
    expect(generateObject).not.toHaveBeenCalled()
  })

  it('refuses someone in no household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    expect(await estimateMealAction({ text: 'laksa', photo: null })).toEqual({
      ok: false,
      error: 'signed-out',
    })
  })

  it('refuses input it was not built for', async () => {
    const bad = { text: 'x', photo: { mimeType: 'image/gif', base64: 'a' } } as never
    expect(await estimateMealAction(bad)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await estimateMealAction({ text: 'x'.repeat(1001), photo: null })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })
})

// The data actions on memory repositories, so these tests check the plumbing around them:
// who is signed in, which household, and what input gets through.
const ID = 'c0ffee00-0000-4000-8000-000000000001'
const DRAFT = {
  eatenOn: '2026-12-14',
  eatenAt: new Date(2026, 11, 14, 13),
  meal: 'lunch' as const,
  name: 'Laksa',
  eatenPercent: null,
  nutrition: { calories: 600, proteinG: 25, carbsG: 60, fatG: 30 },
  estimateSource: 'manual' as const,
  aiConfidence: null,
  note: null,
}

describe('data actions', () => {
  beforeEach(() => {
    vi.mocked(createSupabaseMacrosContainer).mockImplementation(({ userId }) =>
      createMacrosContainer(
        {
          entries: createMemoryFoodEntryRepository(),
          targets: createMemoryTargetRepository(),
          photos: createMemoryPhotoBucket(),
          burns: createMemoryBurnRepository(),
          marks: createMemoryDayMarkRepository(),
        },
        { personId: userId, newId: () => ID },
      ),
    )
  })

  it('builds the use cases for the signed-in person in their household', async () => {
    const result = await getMacrosOverviewAction('2026-12-01')
    expect(result).toMatchObject({ ok: true, value: { entries: [], usesDefaultTargets: true } })
    expect(createSupabaseMacrosContainer).toHaveBeenCalledWith({
      client: CLIENT,
      householdId: 'h1',
      userId: 'user-1',
    })
  })

  it('saves a food for the signed-in person', async () => {
    expect(await saveFoodEntryAction({ id: null, draft: DRAFT })).toMatchObject({
      ok: true,
      value: { id: ID, personId: 'user-1', name: 'Laksa' },
    })
  })

  it('deletes and restores through the use cases', async () => {
    expect(await deleteFoodEntryAction(ID)).toEqual({ ok: false, error: 'not-found' })
    expect(await restoreFoodEntryAction(ID)).toEqual({ ok: false, error: 'not-found' })
  })

  it('saves targets', async () => {
    const targets = { calories: 1900, proteinG: 140, carbsG: 200, fatG: 60 }
    expect(await saveTargetsAction(targets)).toEqual({
      ok: true,
      value: { ...targets, personId: 'user-1' },
    })
  })

  it('refuses when nobody is signed in, before touching the database', async () => {
    signIn(null)
    expect(await getMacrosOverviewAction('2026-12-01')).toEqual({ ok: false, error: 'signed-out' })
    expect(createSupabaseMacrosContainer).not.toHaveBeenCalled()
  })

  it('marks a meal skipped and gives it back with the day', async () => {
    const input = { day: '2026-12-14', meal: 'lunch', said: 'skipped' } as const
    expect(await markDayAction(input)).toEqual({ ok: true, value: undefined })
    signIn(null)
    expect(await markDayAction(input)).toEqual({ ok: false, error: 'signed-out' })
  })

  it('says when the person is in no household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    expect(await deleteFoodEntryAction(ID)).toEqual({ ok: false, error: 'no-household' })
    expect(createSupabaseMacrosContainer).not.toHaveBeenCalled()
  })

  it('refuses input it was not built for, before touching the database', async () => {
    expect(await getMacrosOverviewAction('14 Dec')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await deleteFoodEntryAction('mock-1')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await markDayAction({ day: '2026-12-14', meal: null, said: 'skipped' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await restoreFoodEntryAction('')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await saveFoodEntryAction({ id: null, draft: { ...DRAFT, name: '' } })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await saveTargetsAction({ calories: 100, proteinG: 1, carbsG: 1, fatG: 1 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(getViewer).not.toHaveBeenCalled()
  })
})
