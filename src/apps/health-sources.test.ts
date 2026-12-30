import { expect, it, vi } from 'vitest'
import { loadHealthAction } from './health-actions'
import { loadHealthStart } from './health-sources'

const food = vi.hoisted(() => ({ load: vi.fn() }))
const training = vi.hoisted(() => ({ load: vi.fn() }))
vi.mock('./macros', () => ({ loadFoodHistories: food.load }))
vi.mock('./fitness', () => ({ loadTrainingSummary: training.load }))
vi.mock('./health', () => ({ FIRST_WORKOUT_KCAL: 250 }))

const at = new Date('2026-12-28T11:00:00Z')
const history = {
  target: { calories: 2000, proteinG: 110 },
  foods: [{ eatenOn: '2026-12-28', calories: 600, proteinG: 30 }],
  burns: [
    { id: 'w1', appSlug: 'fitness', burnedAt: at, kcal: 300 },
    { id: 'gone', appSlug: 'fitness', burnedAt: at, kcal: 90 },
  ],
}

it('puts food and training together, naming each burn by its workout', async () => {
  food.load.mockResolvedValue({ own: history, other: { name: 'Two', history } })
  training.load.mockResolvedValue({
    names: { w1: 'Push day' },
    weights: [{ measuredOn: '2026-12-28', weightKg: 70 }],
    upNext: ['Pull day'],
    usualLiftKcal: null,
  })
  const start = await loadHealthStart()
  expect(start?.own).toEqual({
    name: 'You',
    target: { kcal: 2000, proteinG: 110 },
    foods: [{ day: '2026-12-28', kcal: 600, proteinG: 30 }],
    burns: [
      { at, kcal: 300, name: 'Push day' },
      { at, kcal: 90, name: 'Exercise' },
    ],
  })
  expect(start?.other?.name).toBe('Two')
  expect(start).toMatchObject({ workoutKcal: 250, weights: [{ day: '2026-12-28', kg: 70 }] })
})

it('gives nothing when signed out', async () => {
  food.load.mockResolvedValue(null)
  training.load.mockResolvedValue(null)
  expect(await loadHealthAction()).toBeNull()
})
