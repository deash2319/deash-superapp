import { afterEach, describe, expect, it, vi } from 'vitest'
import { createClient } from './server'

const createServerClient = vi.fn<(...args: unknown[]) => object>(() => ({}))

vi.mock('server-only', () => ({}))
vi.mock('@supabase/ssr', () => ({
  createServerClient: (...args: unknown[]) => createServerClient(...args),
}))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }))
vi.mock('./env', () => ({ supabaseEnv: () => ({ url: 'https://x.supabase.co', key: 'key' }) }))

type Options = { global?: { fetch?: typeof fetch } }

describe('createClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks the database once more when it calls a just-renewed sign-in too new', async () => {
    const tooNew = new Response(JSON.stringify({ message: 'JWT issued at future' }), {
      status: 401,
    })
    const network = vi
      .fn()
      .mockResolvedValueOnce(tooNew)
      .mockResolvedValueOnce(new Response('[]', { status: 200 }))
    vi.stubGlobal('fetch', network)
    vi.useFakeTimers()
    try {
      await createClient()
      const options = createServerClient.mock.calls[0]?.[2] as Options
      const pending = options.global?.fetch?.('https://x.supabase.co/rest/v1/t', {})
      await vi.advanceTimersByTimeAsync(1000)
      expect((await pending)?.status).toBe(200)
      expect(network).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
