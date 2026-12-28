import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { createMockWeddingContainer, createSupabaseWeddingContainer } from './wedding.container'
import { loadWeddingStart, openWedding } from './wedding.queries'

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('./wedding.container', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./wedding.container')>()),
  createSupabaseWeddingContainer: vi.fn(),
}))

const CLIENT = { name: 'own client' }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client: CLIENT, userId: 'user-1', householdId: 'h1' },
  } as never)
  vi.mocked(createSupabaseWeddingContainer).mockImplementation(() =>
    createMockWeddingContainer('empty', new Date(2030, 0, 15)),
  )
})

describe('loadWeddingStart', () => {
  it('returns the first screen’s data: the whole household planner', async () => {
    const start = await loadWeddingStart()
    expect(start).toMatchObject({ invites: [], guests: [], tables: [], todos: [] })
    expect(createSupabaseWeddingContainer).toHaveBeenCalledWith({
      client: CLIENT,
      householdId: 'h1',
      userId: 'user-1',
    })
  })

  it('returns null when signed out or in no household', async () => {
    vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'no-household' })
    await expect(loadWeddingStart()).resolves.toBeNull()
    expect(await openWedding()).toEqual({ ok: false, error: 'no-household' })
    expect(createSupabaseWeddingContainer).not.toHaveBeenCalled()
  })
})
