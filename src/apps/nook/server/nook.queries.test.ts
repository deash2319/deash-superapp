import { beforeEach, expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { createMockNookContainer, createSupabaseNookContainer } from './nook.container'
import { loadNookStart, openNook } from './nook.queries'

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('./nook.container', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./nook.container')>()),
  createSupabaseNookContainer: vi.fn(),
}))

const CLIENT = { name: 'own client' }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client: CLIENT, userId: 'u1', householdId: 'h1' },
  } as never)
  vi.mocked(createSupabaseNookContainer).mockReturnValue(
    createMockNookContainer('sample', new Date('2027-01-20T04:00:00Z')),
  )
})

it('opens the library as the signed-in person', async () => {
  expect((await openNook()).ok).toBe(true)
  expect(createSupabaseNookContainer).toHaveBeenCalledWith({
    client: CLIENT,
    householdId: 'h1',
    userId: 'u1',
  })
  expect((await loadNookStart())?.books.length).toBeGreaterThan(0)
})

it('has nothing for someone signed out', async () => {
  vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' })
  expect(await openNook()).toEqual({ ok: false, error: 'signed-out' })
  expect(await loadNookStart()).toBeNull()
})
