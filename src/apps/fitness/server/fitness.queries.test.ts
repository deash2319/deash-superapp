import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { createMemoryFitnessRepositories } from '../application/fitness-rows.memory-repository'
import { createSupabaseFitnessRepositories } from '../infrastructure/fitness-rows.supabase-repository'
import { getSignedInFitness, loadFitnessStart } from './fitness.queries'

vi.mock('@/lib/time-zone/phone-time-zone', () => ({
  getPhoneTimeZone: async () => 'Asia/Singapore',
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('../infrastructure/fitness-rows.supabase-repository', () => ({
  createSupabaseFitnessRepositories: vi.fn(),
}))
vi.mock('./fitness-coach.gemini', () => ({ geminiCoach: {} }))

const CLIENT = { name: 'own client' }
const WEIGHT = { id: 'w1', personId: 'user-1', measuredOn: '2026-12-01', weightKg: 72 }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client: CLIENT, userId: 'user-1', householdId: 'house-1' },
  } as never)
  vi.mocked(createSupabaseFitnessRepositories).mockReturnValue(
    createMemoryFitnessRepositories({ bodyWeights: [WEIGHT] }),
  )
})

describe('loadFitnessStart', () => {
  it('returns the first screen’s data, read as the signed-in person', async () => {
    const start = await loadFitnessStart()
    expect(start?.bodyWeights).toEqual([WEIGHT])
    expect(createSupabaseFitnessRepositories).toHaveBeenCalledWith(CLIENT, {
      householdId: 'house-1',
      userId: 'user-1',
    })
  })

  it('returns null when signed out or in no household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' })
    await expect(loadFitnessStart()).resolves.toBeNull()
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    await expect(getSignedInFitness()).resolves.toBeNull()
    expect(createSupabaseFitnessRepositories).not.toHaveBeenCalled()
  })
})
