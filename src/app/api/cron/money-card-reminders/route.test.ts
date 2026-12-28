// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const runMoneyCardReminders = vi.hoisted(() => vi.fn())
vi.mock('@/apps/money', () => ({ runMoneyCardReminders }))

const call = (authorization?: string) =>
  GET(
    new Request('http://localhost/api/cron/money-card-reminders', {
      headers: authorization ? { authorization } : {},
    }),
  )

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 's3cret')
  runMoneyCardReminders
    .mockReset()
    .mockResolvedValue({ ok: true, value: { people: 2, sent: 2, phones: 3, failed: 0 } })
})
afterEach(() => vi.unstubAllEnvs())

describe('money card reminders', () => {
  it.each([undefined, 'Bearer wrong!'])('rejects %s', async (authorization) => {
    expect((await call(authorization)).status).toBe(401)
    expect(runMoneyCardReminders).not.toHaveBeenCalled()
  })

  it('sends what is due and says how many', async () => {
    const response = await call('Bearer s3cret')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ people: 2, sent: 2, phones: 3, failed: 0 })
  })

  it('answers 503 when push keys are missing', async () => {
    runMoneyCardReminders.mockResolvedValue({ ok: false, error: 'not-configured' })
    expect((await call('Bearer s3cret')).status).toBe(503)
  })
})
