// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { getOverview, type MoneyOverview } from '../application/money-get-overview.use-case'
import type { MoneyPeople } from '../application/money.ports'
import type { MoneyCategory } from '../domain/money-category.entity'
import type { Friend, FriendBill, FriendGroup } from '../domain/money-friend.entity'
import type { Pot, PotContribution } from '../domain/money-pot.entity'
import type { Settlement, SharedExpense } from '../domain/money-shared-expense.entity'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import {
  askerToday,
  balanceText,
  createMoneyAssistantSource,
  RECENT_ROWS,
  summariseMine,
  summariseMineMonths,
  summariseUs,
} from './money.assistant'

// The reads ask the database as the signed-in person; here `getSignedInMoney` answers with an
// overview built from `db.repositories`, which tests can make leak on purpose.
const db = vi.hoisted(() => ({
  app: null as null | { getOverview: (input: { month: string; today: Date }) => Promise<unknown> },
}))
vi.mock('./money.queries', () => ({ getSignedInMoney: async () => db.app }))

const people: MoneyPeople = {
  me: { id: 'deon', name: 'Deon' },
  partner: { id: 'ash', name: 'Ash' },
}

const category = (
  id: string,
  ownerId: string | null,
  name: string,
  budget: number | null = null,
): MoneyCategory => ({
  id,
  ownerId,
  name,
  icon: null,
  parentId: null,
  monthlyBudgetCents: budget,
  position: 0,
  split: null,
})

const charge = (
  id: string,
  ownerId: string,
  spentOn: string,
  description: string,
  amountCents: number,
  categoryId: string | null,
): MoneyTransaction => ({
  id,
  ownerId,
  spentOn,
  description,
  amountCents,
  kind: 'spend',
  categoryId,
  note: 'a private note',
  source: 'app',
  sourceRef: null,
  createdAt: new Date(`${spentOn}T00:00:00Z`),
})

const categories = [
  category('c-deon-food', 'deon', 'Food', 30000),
  category('c-ash-secret', 'ash', 'Ash secret category'),
  category('c-us-home', null, 'Home'),
]

const transactions = [
  charge('t1', 'deon', '2026-12-05', 'Hawker lunch', 650, 'c-deon-food'),
  charge('t2', 'deon', '2026-11-20', 'Grab ride', 1200, null),
  charge('t3', 'ash', '2026-12-06', 'ASH PRIVATE PURCHASE', 99900, 'c-ash-secret'),
]

const expense = (
  id: string,
  paidBy: string,
  amountCents: number,
  otherOwesCents: number,
): SharedExpense => ({
  id,
  spentOn: '2026-12-10',
  description: `Groceries ${id}`,
  amountCents,
  categoryId: 'c-us-home',
  paidBy,
  otherOwesCents,
  otherOwesPercent: null,
  servicePercent: null,
  gstPercent: null,
  items: [],
  note: null,
  overseas: null,
  sortedBy: null,
  isToSort: false,
  settledBy: null,
  scanId: null,
  createdBy: paidBy,
  createdAt: new Date('2026-12-10T00:00:00Z'),
})

const expenses = [expense('x1', 'deon', 10000, 5000), expense('x2', 'ash', 4000, 2000)]
const settlements: Settlement[] = [
  {
    id: 's1',
    fromId: 'ash',
    toId: 'deon',
    amountCents: 1000,
    settledOn: '2026-12-12',
    note: null,
    createdAt: new Date(),
  },
]
const pots: Pot[] = [
  {
    id: 'p1',
    name: 'Wedding',
    targetCents: 3000000,
    targetOn: '2027-11-27',
    createdAt: new Date('2026-01-01'),
  },
]
const friends: Friend[] = [
  {
    id: 'robin',
    name: 'ROBIN FRIEND',
    colour: 0,
    paynowName: 'PAYNOW ROBIN',
    isRemoved: false,
    createdAt: new Date('2026-12-01'),
  },
]
const friendGroups: FriendGroup[] = [
  {
    id: 'crew',
    name: 'SECRET CREW',
    icon: '💃',
    friendIds: ['robin'],
    createdAt: new Date('2026-12-01'),
  },
]
const friendBills: FriendBill[] = [
  {
    id: 'f1',
    payer: { kind: 'member', id: 'deon' },
    spentOn: '2026-12-08',
    description: 'FRIENDS HOTPOT',
    note: null,
    amountCents: 1554_00,
    present: ['deon', 'robin'],
    shares: [
      {
        id: 'fs1',
        friendId: 'robin',
        memberId: 'deon',
        direction: 'to-member',
        owesCents: 777_00,
        settledBy: null,
        position: 0,
      },
    ],
    scanId: null,
    createdBy: 'deon',
    createdAt: new Date('2026-12-08'),
  },
]
const contributions: PotContribution[] = [
  {
    id: 'pc1',
    potId: 'p1',
    memberId: 'deon',
    amountCents: 50000,
    addedOn: '2026-12-01',
    note: null,
    createdAt: new Date(),
  },
  {
    id: 'pc2',
    potId: 'p1',
    memberId: 'ash',
    amountCents: 25000,
    addedOn: '2026-12-02',
    note: null,
    createdAt: new Date(),
  },
]

/**
 * The real overview use case on repositories that leak: they hand back the other person's Mine
 * rows and private categories too, as a broken query or RLS policy might.
 */
const leakyOverview = (month: string) =>
  getOverview({
    people,
    categories: { listVisible: async () => categories } as never,
    transactions: { listOwn: async () => transactions } as never,
    rules: { listOwn: async () => [] } as never,
    expenses: { list: async () => expenses } as never,
    settlements: { list: async () => settlements } as never,
    pots: { listPots: async () => pots, listContributions: async () => contributions } as never,
    friends: {
      listFriends: async () => friends,
      listGroups: async () => friendGroups,
      listPayments: async () => [],
    } as never,
    friendBills: { list: async () => friendBills } as never,
    presets: { list: async () => [] } as never,
  })({ month, today: new Date(2026, 11, 21, 10) })

const ZONE = 'Asia/Singapore'
const context = { now: new Date('2026-12-21T02:00:00Z'), timeZone: ZONE }

describe('askerToday', () => {
  it('uses the asker’s month, not the server’s', () => {
    expect(askerToday({ now: new Date('2026-11-30T17:00:00Z'), timeZone: ZONE }).month).toBe(
      '2026-12',
    )
  })
})

describe('friends who owe you', () => {
  it('never reach the assistant: their names are other people’s details (ADR-0031)', async () => {
    const overview = await leakyOverview('2026-12')
    expect(overview.friends.toComeCents).toBe(777_00)
    const text = JSON.stringify([summariseUs(overview), summariseMine(overview)])
    expect(text).not.toContain('ROBIN')
    expect(text).not.toContain('CREW')
    expect(text).not.toContain('HOTPOT')
    expect(text).not.toContain('777')
  })
})

describe('summariseMine', () => {
  it('gives the asker’s own month: total, categories, tips and newest charges', async () => {
    const mine = summariseMine(await leakyOverview('2026-12'))
    expect(mine).toMatchObject({
      month: '2026-12',
      totalSpent: '$76.50',
      byCategory: [
        { category: 'Your share of Us', spent: '$70.00', budget: null },
        { category: 'Food', spent: '$6.50', budget: '$300.00' },
      ],
      recentCharges: [
        {
          date: '2026-12-05',
          description: 'Hawker lunch',
          amount: '$6.50',
          kind: 'spend',
          category: 'Food',
        },
      ],
    })
  })

  it('never shows the other person’s Mine, even when a repository returns it', async () => {
    const text = JSON.stringify(
      summariseMineMonths(await leakyOverview('2026-12'), await leakyOverview('2026-11')),
    )
    expect(text).not.toContain('ASH PRIVATE PURCHASE')
    expect(text).not.toContain('Ash secret category')
    expect(text).not.toContain('999')
    expect(text).not.toContain('a private note')
  })

  it('drops a row the asker does not own from the newest charges', async () => {
    const overview = await leakyOverview('2026-12')
    const tampered: MoneyOverview = {
      ...overview,
      mine: {
        ...overview.mine,
        transactions: [...overview.mine.transactions, transactions[2] as MoneyTransaction],
      },
    }
    expect(summariseMine(tampered).recentCharges.map((row) => row.description)).toEqual([
      'Hawker lunch',
    ])
  })

  it('caps the newest charges', async () => {
    const overview = await leakyOverview('2026-12')
    const many = Array.from({ length: 30 }, (_, i) =>
      charge(`m${i}`, 'deon', '2026-12-01', `Charge ${i}`, 100, null),
    )
    expect(
      summariseMine({ ...overview, mine: { ...overview.mine, transactions: many } }).recentCharges,
    ).toHaveLength(RECENT_ROWS)
  })

  it('puts last month beside this month', async () => {
    const months = summariseMineMonths(
      await leakyOverview('2026-12'),
      await leakyOverview('2026-11'),
    )
    expect(months.lastMonth).toEqual({
      month: '2026-11',
      totalSpent: '$12.00',
      income: '$0.00',
      byCategory: [
        { category: 'Needs a category', spent: '$12.00', budget: null },
        { category: 'Food', spent: '$0.00', budget: '$300.00' },
      ],
    })
  })
})

describe('summariseUs', () => {
  it('gives shared bills, who owes whom, settlements and pots', async () => {
    const us = summariseUs(await leakyOverview('2026-12'))
    expect(us.sharedBillsThisMonth).toMatchObject({
      total: '$140.00',
      paidByAsker: '$100.00',
      paidByOtherPerson: '$40.00',
      askersShare: '$70.00',
      evenSplit: true,
    })
    expect(us.sharedBillsThisMonth.recentBills[0]).toMatchObject({
      paidBy: expect.any(String),
      otherOwes: expect.any(String),
    })
    expect(us.whoOwesWhom).toBe('Ash owes Deon (the person asking) $20.00.')
    expect(us.recentSettlements).toEqual([
      { date: '2026-12-12', from: 'Ash', to: 'Deon (the person asking)', amount: '$10.00' },
    ])
    expect(us.pots[0]).toMatchObject({
      name: 'Wedding',
      saved: '$750.00',
      savedBy: [
        { person: 'Deon (the person asking)', amount: '$500.00' },
        { person: 'Ash', amount: '$250.00' },
      ],
    })
  })

  it('holds nothing from either person’s Mine', async () => {
    const text = JSON.stringify(summariseUs(await leakyOverview('2026-12')))
    expect(text).not.toContain('ASH PRIVATE PURCHASE')
    expect(text).not.toContain('Hawker lunch')
    expect(text).not.toContain('Ash secret category')
  })
})

describe('balanceText', () => {
  it('says who owes whom in either direction', () => {
    expect(balanceText(people, 0)).toBe('All square: nobody owes anything.')
    expect(balanceText(people, -1250)).toBe('Deon (the person asking) owes Ash $12.50.')
    expect(balanceText({ me: people.me, partner: null }, 500)).toBe(
      'the other person owes Deon (the person asking) $5.00.',
    )
  })
})

describe('money assistant source', () => {
  const source = createMoneyAssistantSource({ slug: 'money', name: 'Money' })

  it('offers the asker’s Mine and Us, under its own slug', () => {
    expect(source.reads.map((read) => read.id)).toEqual(['money.mine', 'money.us'])
    expect(source.reads[0]?.description).toContain('never available')
  })

  it('reads this month and last month as the asker', async () => {
    const asked: string[] = []
    db.app = {
      getOverview: async ({ month }) => {
        asked.push(month)
        return leakyOverview(month)
      },
    }
    const result = (await source.reads[0]?.run(context)) as ReturnType<typeof summariseMineMonths>
    expect(asked.sort()).toEqual(['2026-11', '2026-12'])
    expect(result.thisMonth.month).toBe('2026-12')
    expect(JSON.stringify(result)).not.toContain('ASH PRIVATE PURCHASE')
    const us = (await source.reads[1]?.run(context)) as ReturnType<typeof summariseUs>
    expect(us.month).toBe('2026-12')
  })

  it('throws when nobody is signed in, so Ask reports the read as failed', async () => {
    db.app = null
    await expect(source.reads[0]?.run(context)).rejects.toThrow('signed out')
  })
})
