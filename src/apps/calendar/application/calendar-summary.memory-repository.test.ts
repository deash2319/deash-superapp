import { describe, expect, it } from 'vitest'
import { createMemorySummaryRepository } from './calendar-summary.memory-repository'

const household = { id: 'h1', memberIds: ['a'], badges: [], events: [] }
const send = { householdId: 'h1', userId: 'a', kind: 'today', forDate: '2026-12-15' } as const

describe('createMemorySummaryRepository', () => {
  it('lists the households it was given', async () => {
    const repository = createMemorySummaryRepository([household])
    expect(await repository.listHouseholds('2026-12-15', '2026-12-15', 'UTC')).toEqual([household])
  })

  it('lists the time zones it was given', async () => {
    const repository = createMemorySummaryRepository([], { a: 'Europe/London' })
    expect(await repository.listTimeZones()).toEqual(new Map([['a', 'Europe/London']]))
  })

  it('records a send once', async () => {
    const repository = createMemorySummaryRepository()
    expect(await repository.claim(send)).toBe(true)
    expect(await repository.claim(send)).toBe(false)
    expect(repository.sent()).toEqual([send])
  })

  it('records a send again once it was taken back', async () => {
    const repository = createMemorySummaryRepository()
    await repository.claim(send)
    await repository.release(send)
    expect(repository.sent()).toEqual([])
    expect(await repository.claim(send)).toBe(true)
  })

  it('keeps sends for another day, kind or person apart', async () => {
    const repository = createMemorySummaryRepository()
    await repository.claim(send)
    expect(await repository.claim({ ...send, forDate: '2026-12-16' })).toBe(true)
    expect(await repository.claim({ ...send, kind: 'week' })).toBe(true)
    expect(await repository.claim({ ...send, userId: 'b' })).toBe(true)
  })
})
