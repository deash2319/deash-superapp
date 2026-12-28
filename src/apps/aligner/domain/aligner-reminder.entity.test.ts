import { describe, expect, it } from 'vitest'
import {
  dueReminder,
  reminderMessage,
  REMINDER_MAX_MINUTES,
  REMINDER_MINUTES,
  TEST_REMINDER,
  type ReminderBreak,
} from './aligner-reminder.entity'

const now = new Date('2026-12-14T10:00:00.000Z')
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000)
const outBreak = (overrides: Partial<ReminderBreak> = {}): ReminderBreak => ({
  id: 'b1',
  wearerId: 'ashleigh',
  startedAt: minutesAgo(0),
  reminded30At: null,
  reminded60At: null,
  ...overrides,
})

describe('dueReminder', () => {
  it('has the two reminders, at 30 and 60 minutes, and stops after 3 hours', () => {
    expect(REMINDER_MINUTES).toEqual([30, 60])
    expect(REMINDER_MAX_MINUTES).toBe(180)
  })

  it('is not due before 30 whole minutes', () => {
    expect(dueReminder(outBreak({ startedAt: minutesAgo(29) }), now)).toBeNull()
    const almost = new Date(now.getTime() - (30 * 60_000 - 1_000))
    expect(dueReminder(outBreak({ startedAt: almost }), now)).toBeNull()
  })

  it('is due at 30 minutes once', () => {
    expect(dueReminder(outBreak({ startedAt: minutesAgo(30) }), now)).toBe(30)
    expect(dueReminder(outBreak({ startedAt: minutesAgo(45), reminded30At: now }), now)).toBeNull()
  })

  it('is due at 60 minutes, after the 30-minute one or instead of it', () => {
    expect(dueReminder(outBreak({ startedAt: minutesAgo(60), reminded30At: now }), now)).toBe(60)
    expect(dueReminder(outBreak({ startedAt: minutesAgo(61) }), now)).toBe(60)
  })

  it('sends nothing after the 60-minute reminder', () => {
    expect(
      dueReminder(
        outBreak({ startedAt: minutesAgo(90), reminded30At: now, reminded60At: now }),
        now,
      ),
    ).toBeNull()
  })

  it('skips a break open longer than 3 hours', () => {
    expect(dueReminder(outBreak({ startedAt: minutesAgo(180) }), now)).toBe(60)
    expect(dueReminder(outBreak({ startedAt: minutesAgo(181) }), now)).toBeNull()
  })
})

describe('reminderMessage', () => {
  it('says how long, opens Today and replaces the last reminder', () => {
    expect(reminderMessage(30)).toEqual({
      title: 'Aligners out for 30 minutes',
      body: 'Time to put them back in.',
      url: '/aligner',
      tag: 'aligner-reminder',
    })
    expect(reminderMessage(60).title).toBe('Aligners out for an hour')
    expect(reminderMessage(60).tag).toBe('aligner-reminder')
  })

  it('has a test message that opens Settings', () => {
    expect(TEST_REMINDER.url).toBe('/aligner/settings')
    expect(TEST_REMINDER.title).toBe('Reminders are on')
  })
})
