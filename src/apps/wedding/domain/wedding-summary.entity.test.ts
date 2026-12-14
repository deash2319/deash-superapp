import { describe, expect, it } from 'vitest'
import type { Expense } from './wedding-expense.entity'
import type { Guest, Invite } from './wedding-invite.entity'
import { budgetSummary, guestCounts, seatingCounts, unseatedGuests } from './wedding-summary.entity'
import type { Table } from './wedding-table.entity'

const invite = (id: string, overrides: Partial<Invite>): Invite => ({
  id,
  name: id,
  attendsChurch: true,
  attendsDinner: true,
  rsvp: 'yes',
  dietary: [],
  dietaryOther: null,
  notes: null,
  ...overrides,
})

const guest = (
  id: string,
  inviteId: string,
  tableId: string | null = null,
  position = 0,
): Guest => ({
  id,
  inviteId,
  name: id,
  position,
  tableId,
  seatedAt: tableId ? new Date(2030, 0, 1) : null,
})

const invites = [
  invite('family', {}),
  invite('church-only', { attendsDinner: false, rsvp: 'waiting' }),
  invite('declined', { rsvp: 'no' }),
  invite('not-asked', { attendsChurch: false, attendsDinner: false, rsvp: 'waiting' }),
]
const guests = [
  guest('f1', 'family', 't1'),
  guest('f3', 'family', null, 2),
  guest('f2', 'family', null, 1),
  guest('c1', 'church-only'),
  guest('d1', 'declined'),
  guest('n1', 'not-asked'),
]
const tables: Table[] = [
  { id: 't1', name: 'Table 1', seats: 6, position: 0 },
  { id: 't2', name: 'Table 2', seats: 8, position: 1 },
]

describe('wedding summaries', () => {
  it('counts people, not invites', () => {
    expect(guestCounts(invites, guests)).toEqual({
      invited: 5,
      church: 5,
      dinner: 4,
      yes: 3,
      no: 1,
      waiting: 1,
      notInviting: 1,
    })
  })

  it('counts dinner seating without declined or church-only guests', () => {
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
