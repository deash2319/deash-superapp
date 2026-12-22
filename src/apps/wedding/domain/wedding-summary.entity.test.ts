import { describe, expect, it } from 'vitest'
import type { Expense } from './wedding-expense.entity'
import { NEW_GUEST_FIELDS, type Guest, type Invite } from './wedding-invite.entity'
import { budgetSummary, guestCounts, seatingCounts, unseatedGuests } from './wedding-summary.entity'
import type { Table } from './wedding-table.entity'

const invite = (id: string): Invite => ({ id, name: id, notes: null })

const guest = (
  id: string,
  inviteId: string,
  overrides: Partial<Guest> = {},
  position = 0,
): Guest => ({
  ...NEW_GUEST_FIELDS,
  dietary: [],
  id,
  inviteId,
  name: id,
  position,
  churchRsvp: 'yes',
  dinnerRsvp: 'yes',
  ...overrides,
  seatedAt: overrides.tableId ? new Date(2030, 0, 1) : null,
})

const invites = [invite('family'), invite('church-only'), invite('declined'), invite('not-asked')]
const churchOnly = { attendsDinner: false, churchRsvp: 'waiting', dinnerRsvp: 'waiting' } as const
const neither = {
  attendsChurch: false,
  attendsDinner: false,
  churchRsvp: 'waiting',
  dinnerRsvp: 'waiting',
} as const
const guests = [
  guest('f1', 'family', { tableId: 't1' }),
  guest('f3', 'family', {}, 2),
  guest('f2', 'family', { churchRsvp: 'maybe', dinnerRsvp: 'maybe' }, 1),
  // A sister who comes to church but said no to dinner, in the same family: not offered a seat.
  guest('f4', 'family', { dinnerRsvp: 'no' }, 3),
  guest('c1', 'church-only', churchOnly),
  guest('d1', 'declined', { churchRsvp: 'no', dinnerRsvp: 'no' }),
  guest('n1', 'not-asked', neither),
]
const tables: Table[] = [
  { id: 't1', name: 'Table 1', seats: 6, position: 0 },
  { id: 't2', name: 'Table 2', seats: 8, position: 1 },
]

describe('wedding summaries', () => {
  it('counts church and dinner answers apart', () => {
    expect(guestCounts(invites, guests)).toEqual({
      invited: 6,
      notInviting: 1,
      church: { invited: 6, yes: 3, no: 1, maybe: 1, waiting: 1 },
      dinner: { invited: 5, yes: 2, no: 2, maybe: 1, waiting: 0 },
    })
  })

  it('leaves out people in a removed group', () => {
    expect(guestCounts([invite('family')], guests).invited).toBe(4)
  })

  it('seating offers a dinner guest whose sister said no', () => {
    expect(seatingCounts(invites, guests, tables)).toEqual({
      seated: 1,
      toSeat: 2,
      tables: 2,
      seats: 14,
    })
    expect(unseatedGuests(invites, guests).map((each) => each.id)).toEqual(['f2', 'f3'])
  })

  it('adds paid and to pay against the budget', () => {
    const expenses = [
      { amountCents: 300000, paidOn: '2030-01-01' },
      { amountCents: 600000, paidOn: null },
    ] as Expense[]
    expect(budgetSummary(expenses, 800000)).toEqual({
      budgetCents: 800000,
      paidCents: 300000,
      toPayCents: 600000,
      leftCents: -100000,
    })
    expect(budgetSummary([], null).leftCents).toBeNull()
  })
})
