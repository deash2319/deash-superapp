import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateObject } from '@/integrations/ai/ai'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import { estimateMealAction } from './macros.actions'

vi.mock('@/integrations/ai/ai', () => ({ generateObject: vi.fn() }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

const signIn = (claims: object | null) => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: claims ? { claims } : null }) },
  } as never)
}

const AI_ANSWER = {
  isFood: true,
  name: '  Chicken rice  ',
  items: [
    { name: 'Rice', calories: 310.4 },
    { name: ' ', calories: 10 },
  ],
  calories: 610.4,
  proteinG: 30.04,
  carbsG: 72.26,
  fatG: 22,
  caloriesLow: 520.2,
  caloriesHigh: 700.7,
  confidence: 'medium' as const,
  checkTip: 'Was the rice a full plate?',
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
        items: [{ name: 'Rice', calories: 310 }],
        nutrition: { calories: 610, proteinG: 30, carbsG: 72.3, fatG: 22 },
        caloriesLow: 520,
        caloriesHigh: 701,
        confidence: 'medium',
        checkTip: 'Was the rice a full plate?',
      },
    })
    const request = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(request?.task).toBe('macros-estimate')
    expect(request?.messages).toEqual([{ role: 'user', text: 'chicken rice', images: [] }])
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

  it('refuses when Supabase is not set up', async () => {
    vi.mocked(supabaseEnv).mockReturnValue(null as never)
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
