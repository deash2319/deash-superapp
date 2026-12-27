import { describe, expect, it } from 'vitest'
import {
  readFriends,
  shownOwes,
  sumLine,
  type FriendForm,
  type FriendRow,
} from './money-friend-draft.entity'

const row = (id: string, overrides: Partial<FriendRow> = {}): FriendRow => ({
  id,
  name: id,
  owes: '',
  paid: '',
  paidBefore: null,
  ...overrides,
})

const form = (overrides: Partial<FriendForm> = {}): FriendForm => ({
  total: '100',
  isEven: true,
  rows: [row('Robin'), row('Sam'), row('Kit')],
  ...overrides,
})

describe('shownOwes', () => {
  it('shares the total evenly, to the cent', () => {
    expect(shownOwes(form())).toEqual(['33.34', '33.33', '33.33'])
    expect(shownOwes(form({ total: '' }))).toEqual(['', '', ''])
  })

  it('shows what was typed once someone’s amount was changed', () => {
    const typed = form({ isEven: false, rows: [row('Robin', { owes: '80' }), row('Sam')] })
    expect(shownOwes(typed)).toEqual(['80', ''])
  })
})

describe('sumLine', () => {
  it('says what the amounts add up to, and when that is not the total', () => {
    expect(sumLine(form())).toBe('Adds up to $100.00.')
    const rows = [row('Robin', { owes: '80' }), row('Sam', { owes: '10' })]
    expect(sumLine(form({ isEven: false, rows }))).toBe('Adds up to $90.00, not $100.00.')
    expect(sumLine(form({ isEven: false, rows, total: '' }))).toBe('Adds up to $90.00.')
  })

  it('waits until every amount is there', () => {
    expect(sumLine(form({ total: '' }))).toBeNull()
    expect(sumLine(form({ rows: [] }))).toBeNull()
  })
})

describe('readFriends', () => {
  it('reads names, shares and what was paid already', () => {
    const rows = [row('Robin', { name: ' Robin ', paid: '10' }), row('Sam')]
    expect(readFriends(form({ rows }))).toEqual({
      ok: true,
      people: [
        { id: 'Robin', name: 'Robin', owesCents: 5000, paidCents: 1000 },
        { id: 'Sam', name: 'Sam', owesCents: 5000, paidCents: 0 },
      ],
    })
  })

  it('takes amounts typed by hand with no total, and lets someone have paid too much', () => {
    const rows = [row('Robin', { owes: '20', paid: '50' })]
    expect(readFriends(form({ total: '', isEven: false, rows }))).toEqual({
      ok: true,
      people: [{ id: 'Robin', name: 'Robin', owesCents: 2000, paidCents: 5000 }],
    })
  })

  const typed = (overrides: Partial<FriendRow>) =>
    form({ total: '20', isEven: false, rows: [row('Robin', { owes: '20', ...overrides })] })

  it.each([
    ['nobody', form({ rows: [] }), 'Add at least one person.'],
    ['no total', form({ total: '' }), 'Enter an amount above $0.'],
    ['a zero total', form({ total: '0' }), 'Enter an amount above $0.'],
    ['a total that is not one', form({ total: 'lots' }), 'Enter an amount above $0.'],
    [
      'an odd total with typed amounts',
      { ...typed({}), total: 'lots' },
      'Enter an amount above $0.',
    ],
    ['a missing name', typed({ name: ' ' }), 'Give everyone a name, or remove the empty line.'],
    ['nothing owed', typed({ owes: '' }), 'Enter what Robin owes, above $0.'],
    ['zero owed', typed({ owes: '0' }), 'Enter what Robin owes, above $0.'],
    ['a cent between three', form({ total: '0.02' }), 'Enter what Kit owes, above $0.'],
    ['a bad payment', typed({ paid: '-5' }), 'Enter what Robin has paid, or leave it empty.'],
    ['a sum that is off', typed({ owes: '19.99' }), 'These add up to $19.99, not $20.00.'],
  ])('refuses %s', (_, value, message) => {
    expect(readFriends(value)).toEqual({ ok: false, message })
  })
})
