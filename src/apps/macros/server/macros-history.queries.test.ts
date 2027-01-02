import { beforeEach, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { DEFAULT_TARGETS } from '../domain/macros.constants'
import { loadFoodHistories } from './macros-history.queries'

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: vi.fn() }))
vi.mock('../infrastructure/macros-food-totals.supabase-repository', () => ({
  listFoodTotals: async (_: unknown, personId: string) => [
    { eatenOn: '2026-12-14', calories: personId === 'p1' ? 600 : 400, proteinG: 30 },
  ],
}))
vi.mock('../infrastructure/macros-day-mark.supabase-repository', () => ({
  createSupabaseDayMarkRepository: () => ({
    listForPerson: async (personId: string) => [
      { personId, day: '2026-12-14', said: 'out', meal: null },
    ],
  }),
}))
vi.mock('../infrastructure/macros-burn.supabase-repository', () => ({
  createSupabaseBurnRepository: () => ({ listForPerson: async () => [] }),
}))
vi.mock('../infrastructure/macros-target.supabase-repository', () => ({
  createSupabaseTargetRepository: () => ({
    findForPerson: async (id: string) =>
      id === 'p1' ? { personId: id, calories: 2100, proteinG: 120, carbsG: 1, fatG: 1 } : null,
  }),
}))

beforeEach(() => {
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client: {}, userId: 'p1', householdId: 'h1' },
  } as never)
  vi.mocked(getHubContext).mockResolvedValue({
    members: [
      { id: 'p1', name: 'One' },
      { id: 'p2', name: 'Two' },
    ],
  } as never)
})

it('reads each person’s own food and target', async () => {
  expect(await loadFoodHistories()).toEqual({
    own: {
      target: { calories: 2100, proteinG: 120 },
      foods: [{ eatenOn: '2026-12-14', calories: 600, proteinG: 30 }],
      burns: [],
      marks: [{ personId: 'p1', day: '2026-12-14', said: 'out', meal: null }],
    },
    other: {
      name: 'Two',
      history: {
        target: { calories: DEFAULT_TARGETS.calories, proteinG: DEFAULT_TARGETS.proteinG },
        foods: [{ eatenOn: '2026-12-14', calories: 400, proteinG: 30 }],
        burns: [],
        marks: [{ personId: 'p2', day: '2026-12-14', said: 'out', meal: null }],
      },
    },
  })
})

it('has nobody else without a partner, and nothing signed out', async () => {
  vi.mocked(getHubContext).mockResolvedValue({ members: [{ id: 'p1', name: 'One' }] } as never)
  expect((await loadFoodHistories())?.other).toBeNull()
  vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' } as never)
  expect(await loadFoodHistories()).toBeNull()
})
