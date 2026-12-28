// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const runAlignerReminders = vi.hoisted(() => vi.fn())
vi.mock('@/apps/aligner', () => ({ runAlignerReminders }))

const call = (authorization?: string) =>
  GET(
    new Request('http://localhost/api/cron/aligner-reminders', {
      headers: authorization ? { authorization } : {},
    }),
  )

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 's3cret')
  runAlignerReminders.mockReset().mockResolvedValue({
    ok: true,
    value: { due: 1, sent: 1, phones: 2 },
  })
})
afterEach(() => vi.unstubAllEnvs())

describe('aligner reminders', () => {
  it.each([undefined, 'Bearer wrong!'])('rejects %s', async (authorization) => {
    expect((await call(authorization)).status).toBe(401)
    expect(runAlignerReminders).not.toHaveBeenCalled()
  })

  it('sends the due reminders and says how many', async () => {
    const response = await call('Bearer s3cret')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ due: 1, sent: 1, phones: 2 })
  })

  it('answers 503 when push keys are missing', async () => {
    runAlignerReminders.mockResolvedValue({ ok: false, error: 'not-configured' })
    expect((await call('Bearer s3cret')).status).toBe(503)
  })
})
