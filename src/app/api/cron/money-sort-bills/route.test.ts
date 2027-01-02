// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const runMoneySortBills = vi.hoisted(() => vi.fn())
vi.mock('@/apps/money', () => ({ runMoneySortBills }))

const call = (authorization?: string) =>
  GET(
    new Request('http://localhost/api/cron/money-sort-bills', {
      headers: authorization ? { authorization } : {},
    }),
  )

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 's3cret')
  runMoneySortBills.mockReset().mockResolvedValue({ taken: 2, filed: 1, unsure: 1, failed: 0 })
})
afterEach(() => vi.unstubAllEnvs())

describe('money bill sorting', () => {
  it.each([undefined, 'Bearer wrong!'])('rejects %s', async (authorization) => {
    expect((await call(authorization)).status).toBe(401)
    expect(runMoneySortBills).not.toHaveBeenCalled()
  })

  it('sorts what waits and says how it went, without any bill', async () => {
    const response = await call('Bearer s3cret')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ taken: 2, filed: 1, unsure: 1, failed: 0 })
  })
})
