import { describe, expect, it } from 'vitest'
import type { Expense } from '../domain/wedding-expense.entity'
import type { Guest, Invite } from '../domain/wedding-invite.entity'
import type { Table } from '../domain/wedding-table.entity'
import type { Todo } from '../domain/wedding-todo.entity'
import type { Vendor } from '../domain/wedding-vendor.entity'
import {
  CATEGORY_ROWS,
  GUEST_CATEGORY_ROWS,
  EXPENSE_ROWS,
  fromSettings,
  GUEST_ROWS,
  INVITE_ROWS,
  TABLE_ROWS,
  TODO_ROWS,
  toSettings,
  VENDOR_ROWS,
  type RowMapper,
} from './wedding.mappers'

const roundTrip = <T>(mapper: RowMapper<T>, value: T) => mapper.toRow(mapper.fromRow(value))

const INVITE: Invite = { id: 'i1', name: 'The Wongs', notes: null }
const GUEST: Guest = {
  id: 'g1',
  inviteId: 'i1',
  name: 'Ana',
  position: 1,
  tableId: 't1',
  seatedAt: new Date('2030-01-05T04:00:00.000Z'),
  attendsChurch: true,
  attendsDinner: false,
  dinnerUndecided: true,
  churchRsvp: 'maybe',
  churchCheckBackOn: '2027-06-01',
  dinnerRsvp: 'waiting',
  dinnerCheckBackOn: null,
  replyBy: '2027-04-14',
  waitlistPosition: 2,
  dietary: ['halal', 'no_peanuts'],
  dietaryOther: 'No shellfish',
  side: 'ash',
  code: 'Ana1234',
  phone: '91234567',
  templateId: 'tpl-1',
}
const TABLE: Table = { id: 't1', name: 'Table 1', seats: 8, position: 0 }
const VENDOR: Vendor = {
  id: 'v1',
  name: 'Garden Hall',
  category: 'venue',
  contactName: 'Ms Tan',
  phone: null,
  notes: 'Parking at the back',
}
const EXPENSE: Expense = {
  id: 'e1',
  description: 'Venue deposit',
  category: 'venue',
  amountCents: 150_050,
  dueOn: '2030-02-01',
  paidOn: null,
  vendorId: 'v1',
  remind: true,
}
const TODO: Todo = {
  id: 'd1',
  title: 'Book the church',
  isDone: true,
  doneAt: new Date('2030-01-02T03:00:00.000Z'),
  position: 2,
}

describe('wedding mappers', () => {
  it('reads back every kind of row as it was written', () => {
    expect(roundTrip(INVITE_ROWS, INVITE)).toEqual(INVITE)
    expect(roundTrip(GUEST_ROWS, GUEST)).toEqual(GUEST)
    expect(roundTrip(GUEST_ROWS, { ...GUEST, tableId: null, seatedAt: null })).toEqual({
      ...GUEST,
      tableId: null,
      seatedAt: null,
    })
    expect(roundTrip(TABLE_ROWS, TABLE)).toEqual(TABLE)
    expect(roundTrip(VENDOR_ROWS, VENDOR)).toEqual(VENDOR)
    expect(roundTrip(EXPENSE_ROWS, EXPENSE)).toEqual(EXPENSE)
    expect(roundTrip(TODO_ROWS, TODO)).toEqual(TODO)
    expect(roundTrip(TODO_ROWS, { ...TODO, isDone: false, doneAt: null }).doneAt).toBeNull()
  })

  it('writes snake_case columns', () => {
    expect(GUEST_ROWS.fromRow(GUEST)).toEqual({
      id: 'g1',
      invite_id: 'i1',
      name: 'Ana',
      position: 1,
      table_id: 't1',
      seated_at: '2030-01-05T04:00:00.000Z',
      attends_church: true,
      attends_dinner: false,
      dinner_undecided: true,
      church_rsvp: 'maybe',
      church_check_back_on: '2027-06-01',
      dinner_rsvp: 'waiting',
      dinner_check_back_on: null,
      reply_by: '2027-04-14',
      waitlist_position: 2,
      dietary: ['halal', 'no_peanuts'],
      dietary_other: 'No shellfish',
      side: 'ash',
      code: 'Ana1234',
      phone: '91234567',
      template_id: 'tpl-1',
    })
    // The guest page writes who answered and when; the planner never sends them.
    expect(GUEST_ROWS.fromRow(GUEST)).not.toHaveProperty('answered_at')
    // The old single answer is neither read nor written (ADR-0020).
    expect(GUEST_ROWS.fromRow(GUEST)).not.toHaveProperty('rsvp')
    expect(GUEST_ROWS.columns).not.toMatch(/\brsvp\b|\bcheck_back_on\b/)
    expect(EXPENSE_ROWS.fromRow(EXPENSE)).toMatchObject({ amount_cents: 150_050, vendor_id: 'v1' })
  })

  it('reads amounts that come back as text', () => {
    const row = { ...EXPENSE_ROWS.fromRow(EXPENSE), amount_cents: '150050' }
    expect(EXPENSE_ROWS.toRow(row).amountCents).toBe(150_050)
    expect(
      toSettings({
        id: 's',
        wedding_date: null,
        budget_cents: '800000',
        default_table_seats: 6,
        dinner_pax_limit: null,
        reply_by: null,
      }),
    ).toEqual({
      weddingDate: null,
      budgetCents: 800_000,
      defaultTableSeats: 6,
      dinnerPaxLimit: null,
      replyBy: null,
    })
  })

  it('maps settings both ways', () => {
    const settings = {
      weddingDate: '2030-06-06',
      budgetCents: null,
      defaultTableSeats: 8,
      dinnerPaxLimit: 180,
      replyBy: '2030-03-31',
    }
    expect(fromSettings(settings)).toEqual({
      wedding_date: '2030-06-06',
      budget_cents: null,
      default_table_seats: 8,
      dinner_pax_limit: 180,
      reply_by: '2030-03-31',
    })
    expect(toSettings({ id: 's', ...fromSettings(settings) })).toEqual(settings)
  })

  it('maps groups and who is in them both ways', () => {
    const category = { id: 'c1', name: 'SAICO', kind: 'circle' as const, position: 2 }
    expect(CATEGORY_ROWS.fromRow(category)).toEqual(category)
    expect(roundTrip(CATEGORY_ROWS, category)).toEqual(category)
    const link = { id: 'l1', guestId: 'g1', categoryId: 'c1' }
    expect(GUEST_CATEGORY_ROWS.fromRow(link)).toEqual({
      id: 'l1',
      guest_id: 'g1',
      category_id: 'c1',
    })
    expect(roundTrip(GUEST_CATEGORY_ROWS, link)).toEqual(link)
  })

  it('never writes a maybe for someone in for dinner', () => {
    const both = { ...GUEST, attendsDinner: true, dinnerUndecided: true }
    expect(GUEST_ROWS.fromRow(both)).toMatchObject({
      attends_dinner: true,
      dinner_undecided: false,
    })
  })

  it('turns down a row with an unknown value', () => {
    expect(() =>
      GUEST_ROWS.toRow({ ...GUEST_ROWS.fromRow(GUEST), dinner_rsvp: 'unsure' }),
    ).toThrow()
    expect(() => GUEST_ROWS.toRow({ ...GUEST_ROWS.fromRow(GUEST), side: 'neither' })).toThrow()
    expect(() => VENDOR_ROWS.toRow({ ...VENDOR_ROWS.fromRow(VENDOR), category: 'cake' })).toThrow()
  })
})

describe('invite rows', () => {
  it('invite rows read and write without the old columns', () => {
    expect(INVITE_ROWS.columns).toBe('id, name, notes')
    expect(Object.keys(INVITE_ROWS.fromRow(INVITE)).sort()).toEqual(['id', 'name', 'notes'])
  })
})
