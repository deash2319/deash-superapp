import { describe, expect, it, vi } from 'vitest'
import type { IntentProposal, QuickTextRequest } from '../domain/calendar-intent.entity'
import { interpretQuickText } from './calendar-interpret-quick-text.use-case'
import type { InterpretQuickTextPort } from './calendar.ports'

const request: QuickTextRequest = {
  text: 'move dinner to saturday',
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
      endTime: null,
      allDay: false,
      dayPeriod: null,
      repeats: null,
    },
  ],
}

const answer: IntentProposal = {
  kind: 'edit',
  eventId: 'dinner',
  deleteScope: 'series',
  occurrenceDate: '',
  title: '',
  badgeName: '',
  date: '2026-08-15',
  endDate: '',
  startTime: '',
  endTime: '',
  isAllDay: false,
  dayPeriod: 'none',
  recurrence: 'none',
  matchingEventIds: [],
  message: '',
}

describe('interpretQuickText', () => {
  it('passes a tidy request to the interpreter and returns its proposal', async () => {
    const interpreter = vi.fn<InterpretQuickTextPort>(async () => ({ ok: true, value: answer }))
    const result = await interpretQuickText({ interpreter })({
      ...request,
      text: '  move dinner to saturday ',
    })
    expect(result).toEqual({ ok: true, value: answer })
    expect(interpreter).toHaveBeenCalledWith(request)
  })

  it('passes the interpreter’s failure on', async () => {
    const interpreter = vi.fn<InterpretQuickTextPort>(async () => ({ ok: false, error: 'busy' }))
    expect(await interpretQuickText({ interpreter })(request)).toEqual({ ok: false, error: 'busy' })
  })

  it.each([
    ['an empty line', { ...request, text: '   ' }],
    ['a very long line', { ...request, text: 'x'.repeat(301) }],
    ['a date that is not a date', { ...request, today: 'monday' }],
  ])('refuses %s without calling the AI', async (_, bad) => {
    const interpreter = vi.fn<InterpretQuickTextPort>()
    expect(await interpretQuickText({ interpreter })(bad)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(interpreter).not.toHaveBeenCalled()
  })
})
