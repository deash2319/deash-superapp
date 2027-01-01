import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryPhotoBucket } from '@/lib/photo/photo-bucket.memory-repository'
import { createMemoryBurnRepository } from '../application/macros-burn.memory-repository'
import { getViewer } from '@/lib/auth/viewer'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import { createMemoryDayMarkRepository } from '../application/macros-day-mark.memory-repository'
import { createMemoryFoodEntryRepository } from '../application/macros-food-entry.memory-repository'
import { createMemoryTargetRepository } from '../application/macros-target.memory-repository'
import { MACROS_DAYS_LOADED } from '../domain/macros.constants'
import { createMacrosContainer, createSupabaseMacrosContainer } from './macros.container'
import { loadMacrosStart, openMacros } from './macros.queries'

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('@/lib/time-zone/phone-time-zone', () => ({ getPhoneTimeZone: vi.fn() }))
vi.mock('./macros.container', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./macros.container')>()),
  createSupabaseMacrosContainer: vi.fn(),
}))

const CLIENT = { name: 'own client' }
const app = createMacrosContainer(
  {
    entries: createMemoryFoodEntryRepository(),
    targets: createMemoryTargetRepository(),
    photos: createMemoryPhotoBucket(),
    burns: createMemoryBurnRepository(),
    marks: createMemoryDayMarkRepository(),
  },
  { personId: 'user-1' },
)

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  // 15 Dec in UTC, already 16 Dec in Singapore.
  vi.setSystemTime(new Date('2026-12-15T16:30:00Z'))
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client: CLIENT, userId: 'user-1', householdId: 'h1' },
  } as never)
  vi.mocked(getPhoneTimeZone).mockResolvedValue('Asia/Singapore')
  vi.mocked(createSupabaseMacrosContainer).mockReturnValue(app)
})

describe('loadMacrosStart', () => {
  it('returns the first screen’s data, from the phone’s day back', async () => {
    const getOverview = vi.spyOn(app, 'getOverview')
    const start = await loadMacrosStart()
    expect(start).toMatchObject({ entries: [], usesDefaultTargets: true })
    expect(MACROS_DAYS_LOADED).toBe(60)
    // 59 days before 16 Dec, the phone's day.
    expect(getOverview).toHaveBeenCalledWith('2026-10-18')
    expect(createSupabaseMacrosContainer).toHaveBeenCalledWith({
      client: CLIENT,
      householdId: 'h1',
      userId: 'user-1',
    })
  })

  it('returns null without a phone time zone', async () => {
    vi.mocked(getPhoneTimeZone).mockResolvedValue(null)
    await expect(loadMacrosStart()).resolves.toBeNull()
  })

  it('returns null when signed out or in no household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    await expect(loadMacrosStart()).resolves.toBeNull()
    expect(await openMacros()).toEqual({ ok: false, error: 'no-household' })
  })
})
