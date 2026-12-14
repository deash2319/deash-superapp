// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

const runCalendarSummary = vi.hoisted(() => vi.fn())
vi.mock('@/apps/calendar', () => ({ runCalendarSummary }))

const call = (kind: string, authorization?: string) =>
  GET(
    new Request(`http://localhost/api/cron/calendar-summary/${kind}`, {
      headers: authorization ? { authorization } : {},
    }),
    { params: Promise.resolve({ kind }) },
  )

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 's3cret')
  runCalendarSummary.mockReset().mockResolvedValue({
    ok: true,
    value: { households: 1, empty: 0, sent: 2, phones: 3 },
  })
})
afterEach(() => vi.unstubAllEnvs())

describe('calendar summary', () => {
  it.each([undefined, 'Bearer wrong!'])('rejects %s', async (authorization) => {
    expect((await call('today', authorization)).status).toBe(401)
    expect(runCalendarSummary).not.toHaveBeenCalled()
  })

  it('sends the summary it is asked for and says how many', async () => {
    const response = await call('week', 'Bearer s3cret')
    expect(response.status).toBe(200)
    expect(runCalendarSummary).toHaveBeenCalledWith('week')
    expect(await response.json()).toEqual({ households: 1, empty: 0, sent: 2, phones: 3 })
  })

  it('answers 404 for a summary it does not know', async () => {
    runCalendarSummary.mockResolvedValue({ ok: false, error: 'unknown-kind' })
    expect((await call('monthly', 'Bearer s3cret')).status).toBe(404)
  })

  it('answers 503 when push keys are missing', async () => {
    runCalendarSummary.mockResolvedValue({ ok: false, error: 'not-configured' })
    expect((await call('today', 'Bearer s3cret')).status).toBe(503)
  })
})
