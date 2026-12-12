// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const insert = vi.fn(async () => ({ error: null }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ schema: () => ({ from: () => ({ insert }) }) }),
}))

const call = (authorization?: string) =>
  GET(
    new Request('http://localhost/api/cron/heartbeat', {
      headers: authorization ? { authorization } : {},
    }),
  )

beforeEach(() => vi.stubEnv('CRON_SECRET', 's3cret'))
afterEach(() => {
  vi.unstubAllEnvs()
  insert.mockClear()
})

describe('heartbeat', () => {
  it.each([undefined, 'Bearer wrong!'])('rejects %s', async (authorization) => {
    expect((await call(authorization)).status).toBe(401)
    expect(insert).not.toHaveBeenCalled()
  })

  it('rejects everything when no secret is configured', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect((await call('Bearer ')).status).toBe(401)
  })

  it('writes a row for the scheduler', async () => {
    expect((await call('Bearer s3cret')).status).toBe(200)
    expect(insert).toHaveBeenCalledOnce()
  })
})
