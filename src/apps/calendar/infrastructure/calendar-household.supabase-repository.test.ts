import { describe, expect, it } from 'vitest'
import { calendarDbError } from './calendar-household.supabase-repository'

describe('database errors', () => {
  it('say what failed, falling back to the code', () => {
    expect(calendarDbError('save', { code: '42501' }).message).toBe('calendar: save failed: 42501')
    expect(calendarDbError('save', {}).message).toBe('calendar: save failed: unknown error')
  })
})
