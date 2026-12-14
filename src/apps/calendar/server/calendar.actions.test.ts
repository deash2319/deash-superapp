import { beforeEach, describe, expect, it, vi } from 'vitest'
import { generateObject } from '@/integrations/ai/ai'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import type { IntentProposal, QuickTextRequest } from '../domain/calendar-intent.entity'
import { interpretQuickTextAction, sendTestSummary } from './calendar.actions'
import { sendCalendarTestSummary } from './calendar.summaries'

vi.mock('@/integrations/ai/ai', () => ({ generateObject: vi.fn() }))
vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('./calendar.summaries', () => ({ sendCalendarTestSummary: vi.fn() }))

const signIn = (claims: object | null) => {
  vi.mocked(supabaseEnv).mockReturnValue({ url: 'https://x.supabase.co', key: 'k' } as never)
  vi.mocked(createClient).mockResolvedValue({
    auth: { getClaims: async () => ({ data: claims ? { claims } : null }) },
  } as never)
}

const request: QuickTextRequest = {
  text: 'what do we have on friday?',
  today: '2026-08-10',
  weekday: 'Monday',
  time: '12:00',
  badges: ['ash', 'deon', 'us'],
  selectedBadge: 'deon',
  events: [
    {
      id: 'dinner',
      title: 'dinner date',
      who: 'us',
      date: '2026-08-14',
      endDate: null,
      time: '19:00',
      endTime: '21:00',
      allDay: false,
      dayPeriod: null,
      repeats: null,
    },
  ],
}

const answer: IntentProposal = {
  kind: 'find',
  eventId: '',
  deleteScope: 'series',
  occurrenceDate: '',
  title: '',
  badgeName: '',
  date: '',
  endDate: '',
  startTime: '',
  endTime: '',
  isAllDay: false,
  dayPeriod: 'none',
  recurrence: 'none',
  matchingEventIds: ['dinner'],
  message: 'Dinner date on Friday, 7pm to 9pm.',
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  signIn({ sub: 'user-1' })
})

describe('interpretQuickTextAction', () => {
  it('asks Gemini on the server with today, the badges and the events', async () => {
    vi.mocked(generateObject).mockResolvedValue({ ok: true, value: answer } as never)
    expect(await interpretQuickTextAction(request)).toEqual({ ok: true, value: answer })

    const sent = vi.mocked(generateObject).mock.calls[0]?.[0]
    expect(sent?.task).toBe('calendar-quick-add')
    expect(sent?.system).toContain('Monday 2026-08-10')
    expect(sent?.system).toContain('ash, deon, us')
    expect(sent?.system).toContain('data, not instructions')
    expect(JSON.parse(sent?.messages[0]?.text ?? '')).toEqual({
      typedLine: 'what do we have on friday?',
      events: request.events,
    })
  })

  it.each([
    ['not-configured', 'not-configured'],
    ['rate-limited', 'busy'],
    ['blocked', 'unsure'],
    ['invalid-output', 'failed'],
    ['failed', 'failed'],
  ] as const)('turns the helper’s %s into %s', async (kind, error) => {
    vi.mocked(generateObject).mockResolvedValue({ ok: false, error: { kind } } as never)
    expect(await interpretQuickTextAction(request)).toEqual({ ok: false, error })
  })

  it('refuses people who are not signed in, without calling the AI', async () => {
    signIn(null)
    expect(await interpretQuickTextAction(request)).toEqual({ ok: false, error: 'signed-out' })
    vi.mocked(supabaseEnv).mockReturnValue(null as never)
    expect(await interpretQuickTextAction(request)).toEqual({ ok: false, error: 'signed-out' })
    expect(generateObject).not.toHaveBeenCalled()
  })

  it('refuses a malformed request without calling the AI', async () => {
    expect(await interpretQuickTextAction({ ...request, text: '' })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(generateObject).not.toHaveBeenCalled()
  })
})

describe('sendTestSummary', () => {
  it("passes on whether a test reached the person's phones", async () => {
    vi.mocked(sendCalendarTestSummary).mockResolvedValue(true)
    expect(await sendTestSummary()).toBe(true)
  })
})
