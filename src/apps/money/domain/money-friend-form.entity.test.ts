import { describe, expect, it } from 'vitest'
import type { FriendBill, FriendShare } from './money-friend.entity'
import {
  emptyFriendForm,
  friendFormOf,
  readFriendForm,
  toExact,
  withEveryone,
  withPerson,
  type FriendBillForm,
} from './money-friend-form.entity'

const members = ['me', 'partner']
const form = (overrides: Partial<FriendBillForm> = {}): FriendBillForm => ({
  total: '60',
  present: ['me', 'mei', 'jun'],
  payer: { kind: 'member', id: 'me' },
  exact: null,
  ...overrides,
})

const share = (friendId: string, owesCents: number): FriendShare => ({
  id: friendId,
  friendId,
  memberId: 'me',
  direction: 'to-member',
  owesCents,
  settledBy: null,
  position: 0,
})
const bill = (overrides: Partial<FriendBill> = {}): FriendBill => ({
  id: 'b',
  payer: { kind: 'member', id: 'me' },
  spentOn: '2026-12-08',
  description: 'Hotpot',
  note: null,
  amountCents: 6000,
  present: ['me', 'mei', 'jun'],
  shares: [share('mei', 2000), share('jun', 2000)],
  scanId: null,
  createdBy: 'me',
  createdAt: new Date(2026, 11, 8),
  ...overrides,
})

describe('emptyFriendForm', () => {
  it('starts with only you in, and you as the one who paid', () => {
    expect(emptyFriendForm('me')).toEqual({ ...form(), total: '', present: ['me'] })
  })
})

describe('withPerson', () => {
  it('puts someone in, then takes them out', () => {
    const added = withPerson(form(), 'kai')
    expect(added.present).toEqual(['me', 'mei', 'jun', 'kai'])
    expect(withPerson(added, 'mei').present).toEqual(['me', 'jun', 'kai'])
  })
})

describe('withEveryone', () => {
  it('adds a whole group, each once', () => {
    expect(withEveryone(form(), ['jun', 'kai']).present).toEqual(['me', 'mei', 'jun', 'kai'])
  })
})

describe('friendFormOf', () => {
  it('opens an even bill as even, and another with what each owes', () => {
    expect(friendFormOf(bill(), members)).toEqual(form({ total: '60.00' }))
    const uneven = bill({ shares: [share('mei', 2338), share('jun', 2878)] })
    expect(friendFormOf(uneven, members).exact).toEqual({ mei: '23.38', jun: '28.78' })
  })

  it('opens a bill from before friends were saved as what there was to collect', () => {
    expect(friendFormOf(bill({ amountCents: null, present: null }), members)).toEqual(
      form({ total: '40.00', present: ['mei', 'jun'], exact: { mei: '20.00', jun: '20.00' } }),
    )
  })

  it('puts two lines of one friend on such a bill together', () => {
    const twice = {
      ...bill({ amountCents: null, present: null }),
      shares: [share('mei', 2000), share('mei', 1000)],
    }
    expect(friendFormOf(twice, members)).toMatchObject({
      total: '30.00',
      present: ['mei'],
      exact: { mei: '30.00' },
    })
  })

  it('shows 0 for a friend in on an uneven bill who owes nothing', () => {
    const uneven = bill({ shares: [share('mei', 2338)] })
    expect(friendFormOf(uneven, members).exact).toEqual({ mei: '23.38', jun: '0.00' })
  })

  it('leaves the other of you blank on an uneven bill, as their part is not kept here', () => {
    const uneven = bill({ present: ['me', 'partner', 'mei'], shares: [share('mei', 2338)] })
    expect(friendFormOf(uneven, members).exact).toEqual({ partner: '', mei: '23.38' })
  })
})

describe('readFriendForm', () => {
  it('reads what there is to save', () => {
    expect(readFriendForm(form(), members)).toMatchObject({
      ok: true,
      split: { amountCents: 6000, exact: null },
      debts: [{ owesCents: 2000 }, { owesCents: 2000 }],
    })
    expect(
      readFriendForm(form({ exact: { mei: '10', jun: '0', gone: '9' } }), members),
    ).toMatchObject({
      ok: true,
      split: { exact: { mei: 1000, jun: 0 } },
      debts: [{ owesCents: 1000 }],
    })
  })

  it.each([
    ['no amount', { total: '' }, 'Enter the amount.'],
    ['nothing', { total: '0' }, 'Enter the amount.'],
    ['a gap', { exact: { mei: '10', jun: '' } }, 'Enter what everyone owes, or 0.'],
    ['nobody', { present: ['me'] }, 'Pick a friend who was in on it.'],
  ])('says what is wrong with %s', (_, overrides, message) => {
    expect(readFriendForm(form(overrides), members)).toEqual({ ok: false, message })
  })
})

describe('toExact', () => {
  it('starts from the even shares, or from blanks when there is no amount yet', () => {
    expect(toExact(form(), members).exact).toEqual({ mei: '20.00', jun: '20.00' })
    expect(toExact(form({ total: '' }), members).exact).toEqual({ mei: '', jun: '' })
  })
})
