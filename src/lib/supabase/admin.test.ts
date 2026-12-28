import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminClient } from './admin'

vi.mock('server-only', () => ({}))

const refusal = (message: string) =>
  new Response(JSON.stringify({ code: 'PGRST303', details: null, hint: null, message }), {
    status: 401,
    headers: { 'content-type': 'application/json' },
  })

const rows = () =>
  new Response(JSON.stringify([{ user_id: 'u' }]), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable')
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secret')
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const read = async () => {
  const pending = createAdminClient().from('user_app_prefs').select('user_id').then()
  await vi.advanceTimersByTimeAsync(1000)
  return pending
}

describe('createAdminClient', () => {
  it('needs the secret key', () => {
    vi.stubEnv('SUPABASE_SECRET_KEY', '')
    expect(createAdminClient).toThrow('Supabase admin environment variables are not set')
  })

  it('asks the database once more when it calls the secret key too new', async () => {
    const network = vi
      .fn()
      .mockResolvedValueOnce(refusal('JWT issued at future'))
      .mockResolvedValueOnce(rows())
    vi.stubGlobal('fetch', network)
    expect(await read()).toMatchObject({ data: [{ user_id: 'u' }], error: null })
    expect(network).toHaveBeenCalledTimes(2)
  })

  it('does not ask again for any other refusal', async () => {
    const network = vi.fn().mockResolvedValue(refusal('JWT expired'))
    vi.stubGlobal('fetch', network)
    expect((await read()).error?.message).toBe('JWT expired')
    expect(network).toHaveBeenCalledTimes(1)
  })
})
