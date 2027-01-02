// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { getViewer } from '@/lib/auth/viewer'
import { createSupabaseFake } from '../../../../test/supabase-fake'
import { loadPinsStart, openPins } from './pins.queries'

vi.mock('@/lib/auth/viewer', () => ({ getViewer: vi.fn() }))
vi.mock('./pins.services', () => ({ pinsServices: {} }))

it('reads as the signed-in person', async () => {
  const { client } = createSupabaseFake()
  vi.mocked(getViewer).mockResolvedValue({
    ok: true,
    value: { client, householdId: 'h1', userId: 'u1' },
  })
  expect(await loadPinsStart()).toMatchObject({ personId: 'u1', places: [] })
})

it('gives nothing to someone signed out', async () => {
  vi.mocked(getViewer).mockResolvedValue({ ok: false, error: 'signed-out' })
  expect(await loadPinsStart()).toBeNull()
  expect(await openPins()).toEqual({ ok: false, error: 'signed-out' })
})
