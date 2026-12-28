import { describe, expect, it, vi } from 'vitest'
import { calendarDbError, PAGE_SIZE, readAllRows } from './calendar-household.supabase-repository'

describe('database errors', () => {
  it('say what failed, falling back to the code', () => {
    expect(calendarDbError('save', { code: '42501' }).message).toBe('calendar: save failed: 42501')
    expect(calendarDbError('save', {}).message).toBe('calendar: save failed: unknown error')
  })
})

describe('reading every row', () => {
  it('asks for the next page until one comes back short', async () => {
    const full = Array.from({ length: PAGE_SIZE }, (_, index) => index)
    const page = vi
      .fn()
      .mockResolvedValueOnce({ data: full, error: null })
      .mockResolvedValueOnce({ data: ['last'], error: null })
    expect(await readAllRows('list', page)).toEqual([...full, 'last'])
    expect(page.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
    ])
  })

  it('throws, saying what failed', async () => {
    const page = async () => ({ data: null, error: { message: 'denied' } })
    await expect(readAllRows('list events', page)).rejects.toThrow(
      'calendar: list events failed: denied',
    )
  })
})
