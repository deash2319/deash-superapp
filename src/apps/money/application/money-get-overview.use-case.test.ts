import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from '../domain/money-category.entity'
import type { SharedExpense } from '../domain/money-shared-expense.entity'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import { createMemoryCategoryRepository } from './money-category.memory-repository'
import { getOverview } from './money-get-overview.use-case'
import type { FriendBill } from '../domain/money-friend.entity'
import { createMemoryFriendRepositories } from './money-friend.memory-repository'
import { createMemoryMerchantRuleRepository } from './money-merchant-rule.memory-repository'
import { createMemoryPotRepository } from './money-pot.memory-repository'
import { createMemorySettlementRepository } from './money-settlement.memory-repository'
import { createMemorySharedExpenseRepository } from './money-shared-expense.memory-repository'
import { createMemorySplitPresetRepository } from './money-split-preset.memory-repository'
import { createMemoryTransactionRepository } from './money-transaction.memory-repository'

const people = { me: { id: 'me', name: 'Deon' }, partner: { id: 'partner', name: 'Ash' } }
const today = new Date(2026, 11, 12)

const category = (id: string, ownerId: string | null): MoneyCategory => ({
  id,
  ownerId,
  name: id,
  monthlyBudgetCents: null,
  position: 0,
  split: null,
})

const charge = (id: string, ownerId: string, amountCents: number): MoneyTransaction => ({
  id,
  ownerId,
  spentOn: '2026-12-05',
  description: id,
  amountCents,
  kind: 'spend',
  categoryId: ownerId === 'me' ? 'food' : 'gifts',
  note: null,
  source: 'app',
  sourceRef: null,
  createdAt: today,
})

const stop = { id: 'stop', personId: 'me', percent: 65 }

const bill = (paidBy: string, amountCents: number): SharedExpense => ({
  id: `${paidBy}-${amountCents}`,
  spentOn: '2026-12-01',
  description: 'Bill',
  amountCents,
  categoryId: 'home',
  paidBy,
  otherOwesCents: amountCents / 2,
  otherOwesPercent: null,
  servicePercent: null,
  gstPercent: null,
  items: [],
  note: null,
  settledBy: null,
  scanId: null,
  createdBy: paidBy,
  createdAt: today,
})

const hotpot: FriendBill = {
  id: 'hotpot',
  payer: { kind: 'member', id: 'partner' },
  spentOn: '2026-10-01',
  description: 'Hotpot',
  note: null,
  amountCents: 18_000,
  present: ['partner', 'robin'],
  shares: [
    {
      id: 's1',
      friendId: 'robin',
      memberId: 'partner',
      direction: 'to-member',
      owesCents: 9000,
      settledBy: null,
      position: 0,
    },
  ],
  scanId: null,
  createdBy: 'me',
  createdAt: today,
}

const overviewFor = (viewer: 'me' | 'partner') =>
  getOverview({
    people: viewer === 'me' ? people : { me: people.partner, partner: people.me },
    categories: createMemoryCategoryRepository(viewer, [
      category('food', 'me'),
      category('gifts', 'partner'),
      category('home', null),
    ]),
    transactions: createMemoryTransactionRepository(viewer, [
      charge('chicken rice', 'me', 450),
      charge('ring', 'partner', 99000),
    ]),
    rules: createMemoryMerchantRuleRepository(viewer),
    expenses: createMemorySharedExpenseRepository([bill('me', 148000), bill('partner', 66000)]),
    settlements: createMemorySettlementRepository(),
    pots: createMemoryPotRepository({
      pots: [
        {
          id: 'wedding',
          name: 'Wedding',
          targetCents: 2_000_000,
          targetOn: '2027-11-27',
          createdAt: today,
        },
      ],
      contributions: [
        {
          id: 'c1',
          potId: 'wedding',
          memberId: 'me',
          amountCents: 370_000,
          addedOn: '2026-11-01',
          note: null,
          createdAt: today,
        },
        {
          id: 'c2',
          potId: 'wedding',
          memberId: 'partner',
          amountCents: 250_000,
          addedOn: '2026-11-01',
          note: null,
          createdAt: today,
        },
      ],
    }),
    ...createMemoryFriendRepositories({
      friends: [
        {
          id: 'robin',
          name: 'Robin',
          colour: 0,
          paynowName: null,
          isRemoved: false,
          createdAt: today,
        },
      ],
      groups: [],
      bills: [hotpot],
      payments: [
        {
          id: 'pay',
          friendId: 'robin',
          memberId: 'partner',
          direction: 'to-member',
          amountCents: 2000,
          paidOn: '2026-10-05',
          createdAt: today,
        },
      ],
    }),
    presets: createMemorySplitPresetRepository([stop]),
  })({ month: '2026-12', today })

describe('getOverview', () => {
  it('shows each person only their own Mine, and the same Us to both', async () => {
    const mine = await overviewFor('me')
    const theirs = await overviewFor('partner')
    expect(mine.mine.transactions.map(({ id }) => id)).toEqual(['chicken rice'])
    expect(mine.mineCategories.map(({ id }) => id)).toEqual(['food'])
    expect(theirs.mine.transactions.map(({ id }) => id)).toEqual(['ring'])
    expect(mine.us.totalCents).toBe(theirs.us.totalCents)
  })

  it('shows both of you what friends owe, from any month, outside your own balance', async () => {
    const mine = await overviewFor('me')
    const theirs = await overviewFor('partner')
    expect(mine.friends).toMatchObject({ toComeCents: 0, toPayCents: 0, partnerNetCents: 7000 })
    expect(theirs.friends).toMatchObject({ toComeCents: 7000, partnerNetCents: 0 })
    expect(theirs.friends.accounts).toEqual(mine.friends.partnerAccounts)
    // $70 owed to Ash by a friend changes neither the balance nor anyone's spending.
    expect(mine.balanceCents).toBe(41000)
    expect(theirs.mine.totalCents).toBe(99000 + 107000)
  })

  it('gives both of you the same stops for the split slider', async () => {
    expect((await overviewFor('me')).splitPresets).toEqual([stop])
    expect((await overviewFor('partner')).splitPresets).toEqual([stop])
  })

  it('works out the design’s numbers: Ash owes $410 and the pot is 31% there', async () => {
    const overview = await overviewFor('me')
    expect(overview.balanceCents).toBe(41000)
    expect((await overviewFor('partner')).balanceCents).toBe(-41000)
    expect(overview.us.myShareCents).toBe(107000)
    expect(overview.mine.totalCents).toBe(450 + 107000)
    expect(overview.pots[0]?.progress).toMatchObject({
      savedCents: 620_000,
      percent: 31,
      monthlyNeededCents: 115_000,
    })
  })
})
