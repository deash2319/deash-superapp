import { beforeEach, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { createMemoryFitnessRepositories } from '../application/fitness-rows.memory-repository'
import { createFitnessMocks } from '../infrastructure/fitness.mocks'
import { loadTrainingSummary } from './fitness-summary.queries'

const NOW = new Date(2026, 11, 30, 20)
vi.mock('@/lib/time-zone/phone-time-zone', () => ({
  getPhoneTimeZone: async () => 'Asia/Singapore',
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('../infrastructure/fitness-rows.supabase-repository', () => ({
  createSupabaseFitnessRepositories: () => createMemoryFitnessRepositories(createFitnessMocks(NOW)),
}))
vi.mock('./fitness-workouts.queries', () => ({
  loadBothWorkouts: async () => ({
    own: createFitnessMocks(NOW).workouts ?? [],
    other: { name: 'Two', workouts: [{ id: 'theirs', name: 'Yoga' }] },
  }),
}))

beforeEach(() => {
  vi.mocked(getViewer).mockResolvedValue({ ok: true, value: {} } as never)
})

it('gives names for both people, and weights and the plan for the asker', async () => {
  const summary = await loadTrainingSummary()
  expect(summary?.names).toMatchObject({ 'run-1': 'Run', theirs: 'Yoga' })
  expect(summary?.weights.map(({ measuredOn }) => measuredOn)).toEqual([
    '2026-12-16',
    '2026-12-23',
    '2026-12-30',
  ])
  expect(summary?.upNext).toEqual(['Pull day', 'Leg day', 'Push day'])
  expect(summary?.usualLiftKcal).toBe(380)
})

it('is null signed out', async () => {
  vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' } as never)
  expect(await loadTrainingSummary()).toBeNull()
})
