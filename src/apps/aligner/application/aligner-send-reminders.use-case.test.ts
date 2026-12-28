import { describe, expect, it, vi } from 'vitest'
import {
  createMemoryReminderRepository,
  type MemoryReminderRow,
} from './aligner-reminder.memory-repository'
import type { ReminderNotifier, ReminderRepository } from './aligner-reminder.repository'
import { sendReminders } from './aligner-send-reminders.use-case'

const now = new Date('2026-12-14T10:00:00.000Z')
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000)
const row = (overrides: Partial<MemoryReminderRow> = {}): MemoryReminderRow => ({
  id: 'b1',
  wearerId: 'ashleigh',
  startedAt: minutesAgo(31),
  reminded30At: null,
  reminded60At: null,
  endedAt: null,
  isDeleted: false,
  ...overrides,
})

const setup = (rows: MemoryReminderRow[]) => {
  const memory = createMemoryReminderRepository(rows)
  const notify = vi.fn<ReminderNotifier>(async () => ({ sent: 1, gone: 0, failed: 0 }))
  return { ...memory, notify, send: sendReminders({ reminders: memory.repository, notify }) }
}

describe('sendReminders', () => {
  it('sends the 30-minute reminder to the wearer and marks it', async () => {
    const { send, notify, all } = setup([row()])
    expect(await send(now)).toEqual({ due: 1, sent: 1, phones: 1 })
    expect(notify).toHaveBeenCalledWith(
      'ashleigh',
      expect.objectContaining({ title: 'Aligners out for 30 minutes', url: '/aligner' }),
    )
    expect(all()[0]?.reminded30At).toEqual(now)
  })

  it('never sends the same reminder twice', async () => {
    const { send, notify } = setup([row()])
    await send(now)
    expect(await send(new Date(now.getTime() + 60_000))).toEqual({ due: 0, sent: 0, phones: 0 })
    expect(notify).toHaveBeenCalledOnce()
  })

  it('sends the 60-minute reminder after the 30-minute one', async () => {
    const { send, notify, all } = setup([row({ startedAt: minutesAgo(60), reminded30At: now })])
    await send(now)
    expect(notify).toHaveBeenCalledWith(
      'ashleigh',
      expect.objectContaining({ title: 'Aligners out for an hour' }),
    )
    expect(all()[0]?.reminded60At).toEqual(now)
  })

  it('sends only the 60-minute reminder when both are due', async () => {
    const { send, notify } = setup([row({ startedAt: minutesAgo(70) })])
    await send(now)
    expect(notify).toHaveBeenCalledOnce()
    expect(notify.mock.calls[0]?.[1].title).toBe('Aligners out for an hour')
  })

  it('leaves breaks alone that are not due, finished or open for hours', async () => {
    const { send, notify } = setup([
      row({ id: 'early', startedAt: minutesAgo(10) }),
      row({ id: 'ended', endedAt: now }),
      row({ id: 'forgotten', startedAt: minutesAgo(200) }),
    ])
    expect(await send(now)).toEqual({ due: 0, sent: 0, phones: 0 })
    expect(notify).not.toHaveBeenCalled()
  })

  it('does not send when another run claimed the reminder first', async () => {
    const reminders: ReminderRepository = {
      listOpen: async () => [row()],
      claim: async () => false,
    }
    const notify = vi.fn<ReminderNotifier>()
    expect(await sendReminders({ reminders, notify })(now)).toEqual({ due: 1, sent: 0, phones: 0 })
    expect(notify).not.toHaveBeenCalled()
  })

  it('looks only at breaks started in the last 3 hours', async () => {
    const listOpen = vi.fn<ReminderRepository['listOpen']>(async () => [])
    await sendReminders({ reminders: { listOpen, claim: vi.fn() }, notify: vi.fn() })(now)
    expect(listOpen).toHaveBeenCalledWith(minutesAgo(180))
  })

  it('counts the phones each reminder reached', async () => {
    const { repository } = createMemoryReminderRepository([row(), row({ id: 'b2' })])
    const notify = vi.fn<ReminderNotifier>(async () => ({ sent: 2, gone: 1, failed: 0 }))
    expect(await sendReminders({ reminders: repository, notify })(now)).toEqual({
      due: 2,
      sent: 2,
      phones: 4,
    })
  })
})
