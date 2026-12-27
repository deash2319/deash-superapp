// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import nextConfig from '../next.config'

const KEYS = { keys: [{ kty: 'EC', kid: 'current', key_ops: ['verify'], crv: 'P-256', x: 'x' }] }

const builtIn = async () => (await nextConfig()).env?.SUPABASE_SIGNING_KEYS

describe('next.config sign-in keys', () => {
  const network = vi.fn<typeof fetch>()

  beforeEach(() => {
    network.mockReset()
    vi.stubGlobal('fetch', network)
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://x.supabase.co')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("builds in the project's public keys", async () => {
    network.mockResolvedValue(new Response(JSON.stringify(KEYS)))
    expect(JSON.parse((await builtIn()) ?? '')).toEqual(KEYS)
    expect(network.mock.calls[0]?.[0]).toBe('https://x.supabase.co/auth/v1/.well-known/jwks.json')
  })

  it('asks nobody when Supabase is not set up', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '')
    expect(await builtIn()).toBe('')
    expect(network).not.toHaveBeenCalled()
  })

  it('still builds when Supabase does not answer', async () => {
    network.mockRejectedValue(new Error('down'))
    expect(await builtIn()).toBe('')
  })

  it('still builds when Supabase answers with an error', async () => {
    network.mockResolvedValue(new Response('{}', { status: 404 }))
    expect(await builtIn()).toBe('')
  })

  it('never builds in a shared secret', async () => {
    const secret = { keys: [{ kty: 'oct', kid: 'old', key_ops: ['verify'], k: 'secret' }] }
    network.mockResolvedValue(new Response(JSON.stringify(secret)))
    expect(await builtIn()).toBe('')
  })
})
