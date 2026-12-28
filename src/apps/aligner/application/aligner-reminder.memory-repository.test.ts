import { describe, expect, it } from 'vitest'
import {
  createMemoryReminderRepository,
  type MemoryReminderRow,
} from './aligner-reminder.memory-repository'

const at = new Date('2026-12-14T10:00:00.000Z')
const row = (overrides: Partial<MemoryReminderRow> = {}): MemoryReminderRow => ({
  id: 'b1',
  wearerId: 'ashleigh',
  startedAt: new Date('2026-12-14T09:20:00.000Z'),
  reminded30At: null,
  reminded60At: null,
  endedAt: null,
  isDeleted: false,
  ...overrides,
})

describe('memory reminder repository', () => {
  it('lists open, live breaks not yet reminded at 60 minutes, started after the cutoff', async () => {
    const { repository } = createMemoryReminderRepository([
      row(),
      row({ id: 'ended', endedAt: at }),
      row({ id: 'deleted', isDeleted: true }),
      row({ id: 'done', reminded60At: at }),
      row({ id: 'old', startedAt: new Date('2026-12-14T06:00:00.000Z') }),
    ])
    const open = await repository.listOpen(new Date('2026-12-14T07:00:00.000Z'))
    expect(open).toEqual([
      {
        id: 'b1',
        wearerId: 'ashleigh',
        startedAt: row().startedAt,
        reminded30At: null,
        reminded60At: null,
      },
    ])
  })

  it('claims each reminder once', async () => {
    const { repository, all } = createMemoryReminderRepository([row()])
    expect(await repository.claim('b1', 30, at)).toBe(true)
    expect(await repository.claim('b1', 30, at)).toBe(false)
    expect(await repository.claim('b1', 60, at)).toBe(true)
    expect(await repository.claim('b1', 60, at)).toBe(false)
    expect(all()[0]).toMatchObject({ reminded30At: at, reminded60At: at })
  })

  it('claims nothing for a missing, finished or deleted break', async () => {
    const { repository } = createMemoryReminderRepository([
      row({ id: 'ended', endedAt: at }),
      row({ id: 'deleted', isDeleted: true }),
    ])
    expect(await repository.claim('missing', 30, at)).toBe(false)
    expect(await repository.claim('ended', 30, at)).toBe(false)
    expect(await repository.claim('deleted', 60, at)).toBe(false)
  })

  it('claims no 30-minute reminder after the 60-minute one', async () => {
    const { repository } = createMemoryReminderRepository([row({ reminded60At: at })])
    expect(await repository.claim('b1', 30, at)).toBe(false)
  })
})
