import { describe, expect, it, vi } from 'vitest'
import { createAnonClient } from '@/lib/supabase/anon'
import { openGuestPages } from './wedding-guest.container'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/anon', () => ({ createAnonClient: vi.fn() }))

describe('openGuestPages', () => {
  it('uses the sample guests in memory without Supabase, the same store each time', async () => {
    vi.mocked(createAnonClient).mockReturnValue(null)
    const first = openGuestPages()
    expect(openGuestPages()).toBe(first)
    expect((await first.open('TestFriend1', 'client')).ok).toBe(true)
  })

  it('calls the wedding_public functions with Supabase', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })
    vi.mocked(createAnonClient).mockReturnValue({ schema: () => ({ rpc }) } as never)
    expect(await openGuestPages().open('Nope1234', 'client')).toEqual({
      ok: false,
      error: 'wrong-code',
    })
    expect(rpc).toHaveBeenCalledWith('open_session', {
      p_code: 'Nope1234',
      p_client_hash: 'client',
    })
  })
})
