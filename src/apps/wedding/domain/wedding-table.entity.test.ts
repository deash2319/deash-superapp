import { describe, expect, it } from 'vitest'
import { NEW_GUEST_FIELDS, type Guest } from './wedding-invite.entity'
import {
  guestsAt,
  guestsToUnseat,
  nextTableName,
  seatsFreeLabel,
  seatsLabel,
  tableDraftSchema,
} from './wedding-table.entity'

const seated = (id: string, tableId: string | null, minute: number): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId: 'i1',
  name: id,
  position: 0,
  tableId,
  seatedAt: tableId ? new Date(2030, 0, 1, 12, minute) : null,
})

const guests = [
  seated('c', 't1', 3),
  seated('a', 't1', 1),
  seated('b', 't1', 2),
  seated('z', 't2', 0),
]

describe('tables', () => {
  it('checks the name and seats', () => {
    expect(tableDraftSchema.parse({ name: ' Family ', seats: 6 })).toEqual({
      name: 'Family',
      seats: 6,
    })
    expect(tableDraftSchema.safeParse({ name: '', seats: 6 }).success).toBe(false)
    expect(tableDraftSchema.safeParse({ name: 'T', seats: 0 }).success).toBe(false)
    expect(tableDraftSchema.safeParse({ name: 'T', seats: 31 }).success).toBe(false)
  })

  it('lists a table’s guests in the order they were seated', () => {
    expect(guestsAt('t1', guests).map((guest) => guest.id)).toEqual(['a', 'b', 'c'])
  })

  it('unseats the latest seated when the seats go down', () => {
    expect(guestsToUnseat('t1', 1, guests).map((guest) => guest.id)).toEqual(['b', 'c'])
    expect(guestsToUnseat('t1', 6, guests)).toEqual([])
  })

  it('labels seats and names a new table', () => {
    expect(seatsLabel(5, 6)).toBe('5 of 6 seats')
    expect(seatsFreeLabel(5, 6)).toBe('5 seated · 1 seat free')
    expect(seatsFreeLabel(4, 6)).toBe('4 seated · 2 seats free')
    expect(seatsFreeLabel(7, 6)).toBe('7 seated · 0 seats free')
    expect(nextTableName([])).toBe('Table 1')
  })
})
