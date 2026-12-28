import { describe, expect, it } from 'vitest'
import type { MealEstimate } from '../domain/macros-meal-estimate.entity'
import type { EstimateMealPort } from './macros.ports'
import { estimateMeal, MAX_PHOTO_BASE64_LENGTH } from './macros-estimate-meal.use-case'

const estimate: MealEstimate = {
  isFood: true,
  name: 'Chicken rice',
  items: [{ name: 'Rice', calories: 300 }],
  nutrition: { calories: 610, proteinG: 28, carbsG: 75, fatG: 21 },
  caloriesLow: 520,
  caloriesHigh: 700,
  confidence: 'medium',
  checkTip: 'Was the rice a full plate?',
  foodBox: null,
}

const answering =
  (answer: Awaited<ReturnType<EstimateMealPort>>): EstimateMealPort =>
  async () =>
    answer

describe('estimateMeal', () => {
  it('passes the trimmed description on and returns the estimate', async () => {
    const seen: string[] = []
    const run = estimateMeal({
      estimator: async (meal) => {
        seen.push(meal.text)
        return { ok: true, value: estimate }
      },
    })
    expect(await run({ text: '  chicken rice ', photo: null })).toEqual({
      ok: true,
      value: estimate,
    })
    expect(seen).toEqual(['chicken rice'])
  })

  it('needs words or a photo', async () => {
    const run = estimateMeal({ estimator: answering({ ok: true, value: estimate }) })
    expect(await run({ text: ' ', photo: null })).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('refuses a photo too big to send', async () => {
    const run = estimateMeal({ estimator: answering({ ok: true, value: estimate }) })
    const photo = {
      mimeType: 'image/jpeg' as const,
      base64: 'a'.repeat(MAX_PHOTO_BASE64_LENGTH + 1),
    }
    expect(await run({ text: '', photo })).toEqual({ ok: false, error: 'invalid-input' })
  })

  it('says when the picture is not food', async () => {
    const run = estimateMeal({
      estimator: answering({ ok: true, value: { ...estimate, isFood: false } }),
    })
    expect(await run({ text: 'my desk', photo: null })).toEqual({ ok: false, error: 'ai-unsure' })
  })

  it.each([
    ['not-configured', 'ai-not-configured'],
    ['busy', 'ai-busy'],
    ['failed', 'ai-failed'],
  ] as const)('turns %s into %s', async (from, to) => {
    const run = estimateMeal({ estimator: answering({ ok: false, error: from }) })
    expect(await run({ text: 'toast', photo: null })).toEqual({ ok: false, error: to })
  })
})
