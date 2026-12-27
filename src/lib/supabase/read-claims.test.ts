// @vitest-environment node
import { createClient, type JWK } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readClaims } from './read-claims'

const ME = '6f1c2a4e-8b3d-4c5e-9a7f-1b2c3d4e5f60'
const ES256 = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' }

const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

const makeKey = async (kid: string) => {
  const pair = await crypto.subtle.generateKey(ES256, true, ['sign', 'verify'])
  const publicKey = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid } as JWK
  return { kid, publicKey, privateKey: pair.privateKey }
}
type Key = Awaited<ReturnType<typeof makeKey>>

const expiresAt = Math.floor(Date.now() / 1000) + 3600

const signToken = async ({ kid, privateKey }: Key) => {
  const content = `${part({ alg: 'ES256', typ: 'JWT', kid })}.${part({ sub: ME, exp: expiresAt })}`
  const signature = await crypto.subtle.sign(ES256, privateKey, Buffer.from(content))
  return `${content}.${Buffer.from(signature).toString('base64url')}`
}

/** A real Supabase client signed in with the token; `published` is what fetching the keys gives. */
const signedInClient = (token: string, published: Key[] = []) => {
  const network = vi.fn(
    async () => new Response(JSON.stringify({ keys: published.map((key) => key.publicKey) })),
  )
  const session = JSON.stringify({
    access_token: token,
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: ME },
  })
  const client = createClient('https://x.supabase.co', 'key', {
    global: { fetch: network },
    auth: {
      // Fetched keys are kept per storage key, so each test needs its own.
      storageKey: crypto.randomUUID(),
      autoRefreshToken: false,
      storage: { getItem: () => session, setItem: () => {}, removeItem: () => {} },
    },
  })
  return { client, network }
}

const buildIn = (...keys: Key[]) =>
  vi.stubEnv('SUPABASE_SIGNING_KEYS', JSON.stringify({ keys: keys.map((key) => key.publicKey) }))

describe('readClaims', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('checks the token with the built-in keys, with no request', async () => {
    const key = await makeKey('current')
    buildIn(key)
    const { client, network } = signedInClient(await signToken(key))
    const { data } = await readClaims(client)
    expect(data?.claims.sub).toBe(ME)
    expect(network).not.toHaveBeenCalled()
  })

  it('fetches the keys for a token signed with a newer key', async () => {
    const newer = await makeKey('newer')
    buildIn(await makeKey('current'))
    const { client, network } = signedInClient(await signToken(newer), [newer])
    const { data } = await readClaims(client)
    expect(data?.claims.sub).toBe(ME)
    expect(network).toHaveBeenCalledTimes(1)
  })

  it('fetches the keys when none are built in', async () => {
    const key = await makeKey('current')
    vi.stubEnv('SUPABASE_SIGNING_KEYS', '')
    const { client, network } = signedInClient(await signToken(key), [key])
    const { data } = await readClaims(client)
    expect(data?.claims.sub).toBe(ME)
    expect(network).toHaveBeenCalledTimes(1)
  })

  it('refuses a token that only claims to be signed with a built-in key', async () => {
    buildIn(await makeKey('current'))
    const forged = await signToken(await makeKey('current'))
    const { client } = signedInClient(forged)
    const { data, error } = await readClaims(client)
    expect(data).toBeNull()
    expect(error).not.toBeNull()
  })
})
