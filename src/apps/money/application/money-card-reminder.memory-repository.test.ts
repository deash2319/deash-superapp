import { describe, expect, it } from 'vitest'
import { createMemoryCardReminderRepository } from './money-card-reminder.memory-repository'

const send = {
  householdId: 'h1',
  userId: 'deon',
  cardId: 'card-1',
  kind: 'bill' as const,
  period: '2027-03',
  round: 0 as const,
  forDate: '2027-03-15',
}

describe('memory card reminders', () => {
  it('claims a send once, and again after it was taken back', async () => {
    const { repository, sent } = createMemoryCardReminderRepository(
      [],
      new Map([['deon', 'Asia/Singapore']]),
    )
    expect(await repository.listTimeZones()).toEqual(new Map([['deon', 'Asia/Singapore']]))
    expect(await repository.listHouseholds()).toEqual([])
    expect(await repository.claim(send)).toBe(true)
    expect(await repository.claim(send)).toBe(false)
    expect(await repository.claim({ ...send, round: 3 })).toBe(true)
    expect(await repository.claim({ ...send, userId: 'ash' })).toBe(true)
    await repository.release(send)
    expect(sent()).toHaveLength(2)
    expect(await repository.claim(send)).toBe(true)
  })
})
