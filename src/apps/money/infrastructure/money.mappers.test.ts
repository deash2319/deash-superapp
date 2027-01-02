import { describe, expect, it } from 'vitest'
import {
  categoryChanges,
  categoryRow,
  categoryRowSchema,
  friendBillRow,
  friendBillRowSchema,
  friendShareRow,
  friendShareRowSchema,
  mapRows,
  merchantRuleRow,
  merchantRuleRowSchema,
  potContributionRow,
  potContributionRowSchema,
  potRow,
  potRowSchema,
  settlementRowSchema,
  sharedExpenseRow,
  sharedExpenseRowSchema,
  splitItemRow,
  toCategory,
  toFriendBill,
  toFriendShare,
  toMerchantRule,
  toPot,
  toPotContribution,
  toSettlement,
  toSharedExpense,
  toSplitItem,
  toTransaction,
  transactionChanges,
  transactionRow,
  transactionRowSchema,
} from './money.mappers'
import { HOUSEHOLD, ME, PARTNER, transactionDbRow } from './money-test-rows.fixture'

const owner = { householdId: HOUSEHOLD, userId: ME }
const at = new Date('2026-12-01T01:00:00.000Z')

describe('mapRows', () => {
  it('checks every row and maps it', () => {
    const rows = [
      {
        id: 'c1',
        owner_id: null,
        name: 'Food',
        icon: '🍴',
        parent_id: 'c0',
        monthly_budget_cents: null,
        position: 0,
        split_person_id: null,
        split_percent: null,
      },
    ]
    expect(mapRows(categoryRowSchema, rows, toCategory)).toEqual([
      {
        id: 'c1',
        ownerId: null,
        name: 'Food',
        icon: '🍴',
        parentId: 'c0',
        monthlyBudgetCents: null,
        position: 0,
        split: null,
      },
    ])
  })

  it('fails loudly when a column has the wrong shape', () => {
    const rows = [
      {
        id: 'c1',
        owner_id: null,
        name: 'Food',
        monthly_budget_cents: '12',
        position: 0,
        split_person_id: null,
        split_percent: null,
      },
    ]
    expect(() => mapRows(categoryRowSchema, rows, toCategory)).toThrow()
  })
})

describe('categories', () => {
  const category = {
    id: 'c1',
    ownerId: ME,
    name: 'Food',
    icon: null,
    parentId: null,
    monthlyBudgetCents: 50000,
    position: 2,
    split: null,
  }

  it('carries the usual split both ways, reading a text percent as a number', () => {
    const home = { ...category, ownerId: null, split: { personId: PARTNER, percent: 62.5 } }
    const row = categoryRow(home, owner)
    expect(row).toMatchObject({ split_person_id: PARTNER, split_percent: 62.5 })
    const read = categoryRowSchema.parse({ ...row, split_percent: '62.50' })
    expect(toCategory(read)).toEqual(home)
  })

  it('edits everything but the owner', () => {
    expect(categoryChanges(category)).toEqual({
      name: 'Food',
      icon: null,
      parent_id: null,
      monthly_budget_cents: 50000,
      position: 2,
      split_person_id: null,
      split_percent: null,
    })
  })

  it('adds a new row with household, owner and who made it', () => {
    expect(categoryRow(category, owner)).toEqual({
      id: 'c1',
      household_id: HOUSEHOLD,
      owner_id: ME,
      created_by: ME,
      name: 'Food',
      icon: null,
      parent_id: null,
      monthly_budget_cents: 50000,
      position: 2,
      split_person_id: null,
      split_percent: null,
    })
  })
})

describe('transactions', () => {
  const transaction = toTransaction(transactionRowSchema.parse(transactionDbRow('t1')))

  it('reads a row into a transaction, with a real date', () => {
    expect(transaction).toEqual({
      id: 't1',
      ownerId: ME,
      spentOn: '2026-12-01',
      description: 'Kopi',
      amountCents: 180,
      kind: 'spend',
      categoryId: null,
      note: null,
      source: 'app',
      sourceRef: null,
      createdAt: at,
    })
  })

  it('refuses a kind the app does not know', () => {
    expect(() => transactionRowSchema.parse(transactionDbRow('t1', { kind: 'gift' }))).toThrow()
  })

  it('never edits owner, source or when it was added', () => {
    expect(Object.keys(transactionChanges(transaction)).sort()).toEqual(
      ['amount_cents', 'category_id', 'description', 'kind', 'note', 'spent_on'].sort(),
    )
  })

  it('round-trips through a new row', () => {
    const row = transactionRow(transaction, owner)
    expect(row).toMatchObject({ household_id: HOUSEHOLD, created_by: ME, source: 'app' })
    expect(toTransaction(transactionRowSchema.parse(row))).toEqual(transaction)
  })
})

describe('merchant rules', () => {
  it('maps both ways', () => {
    const rule = { id: 'r1', ownerId: ME, match: 'grab', categoryId: 'c1' }
    const row = merchantRuleRow(rule, owner)
    expect(row).toEqual({
      id: 'r1',
      household_id: HOUSEHOLD,
      owner_id: ME,
      created_by: ME,
      match: 'grab',
      category_id: 'c1',
    })
    expect(toMerchantRule(merchantRuleRowSchema.parse(row))).toEqual(rule)
  })
})

describe('shared expenses', () => {
  const dbRow = {
    id: 'e1',
    spent_on: '2026-12-02',
    description: 'Dinner',
    amount_cents: 8000,
    original_currency: null,
    original_amount: null,
    original_rate: null,
    is_estimate: false,
    category_id: null,
    category_set_by: null,
    sort_tries: null,
    paid_by: PARTNER,
    other_owes_cents: 4000,
    other_owes_percent: null,
    service_percent: '10',
    gst_percent: '9',
    settled_by: null,
    scan_id: 'scan',
    note: null,
    created_by: null,
    created_at: at.toISOString(),
  }

  it('reads text percents as numbers, sorts items and falls back to the payer as creator', () => {
    const items = [
      toSplitItem({
        id: 'i2',
        expense_id: 'e1',
        name: 'B',
        amount_cents: 1,
        for_whom: 'both',
        position: 1,
      }),
      toSplitItem({
        id: 'i1',
        expense_id: 'e1',
        name: 'A',
        amount_cents: 2,
        for_whom: 'payer',
        position: 0,
      }),
    ]
    const expense = toSharedExpense(sharedExpenseRowSchema.parse(dbRow), items)
    expect(expense.servicePercent).toBe(10)
    expect(expense.gstPercent).toBe(9)
    expect(expense.items.map((item) => item.id)).toEqual(['i1', 'i2'])
    expect(expense.createdBy).toBe(PARTNER)
  })

  it('keeps the percentage a bill was split by, and tells none from 0%', () => {
    const read = (percent: unknown) =>
      toSharedExpense(sharedExpenseRowSchema.parse({ ...dbRow, other_owes_percent: percent }), [])
    expect(read('35.00').otherOwesPercent).toBe(35)
    expect(read(0).otherOwesPercent).toBe(0)
    expect(read(null).otherOwesPercent).toBeNull()
    expect(sharedExpenseRow(read(35), owner).other_owes_percent).toBe(35)
  })

  it('writes a new expense and its items into the household', () => {
    const expense = toSharedExpense(sharedExpenseRowSchema.parse(dbRow), [])
    expect(sharedExpenseRow(expense, owner)).toMatchObject({
      id: 'e1',
      household_id: HOUSEHOLD,
      created_by: ME,
      paid_by: PARTNER,
      service_percent: 10,
    })
    const item = { id: 'i1', name: 'A', amountCents: 2, forWhom: 'payer' as const, position: 0 }
    expect(splitItemRow(item, 'e1', owner)).toEqual({
      id: 'i1',
      household_id: HOUSEHOLD,
      expense_id: 'e1',
      created_by: ME,
      name: 'A',
      amount_cents: 2,
      for_whom: 'payer',
      position: 0,
    })
  })
})

describe('friends’ bills', () => {
  const share = {
    id: 'fs1',
    friendId: 'robin',
    memberId: PARTNER,
    direction: 'to-member' as const,
    owesCents: 3000,
    settledBy: null,
    position: 0,
  }

  it('round-trips a bill and its shares, in order', () => {
    const shares = [share, { ...share, id: 'fs2', friendId: 'sam', owesCents: 3001, position: 1 }]
    const bill = {
      id: 'f1',
      payer: { kind: 'member' as const, id: PARTNER },
      spentOn: '2026-12-08',
      description: 'Hotpot',
      note: null,
      amountCents: 9001,
      present: [PARTNER, 'robin', 'sam'],
      shares,
      scanId: null,
      createdBy: ME,
      createdAt: at,
    }
    const row = friendBillRow(bill, owner)
    expect(row).toMatchObject({ household_id: HOUSEHOLD, owed_to: PARTNER, paid_by_friend: null })
    const rows = shares.map((each) => ({
      ...friendShareRow(each),
      bill_id: 'f1',
      settled_by: null,
    }))
    const read = mapRows(friendShareRowSchema, [...rows].reverse(), toFriendShare)
    expect(
      toFriendBill(friendBillRowSchema.parse({ ...row, scan_id: null, created_by: ME }), read),
    ).toEqual(bill)
  })

  it('never writes what settled a share, or the old app’s running total', () => {
    const written = Object.keys(friendShareRow(share))
    expect(written).not.toContain('settled_by')
    expect(written).not.toContain('paid_cents')
  })
})

describe('settlements and pots', () => {
  it('reads a settlement', () => {
    const row = {
      id: 's1',
      from_id: ME,
      to_id: PARTNER,
      amount_cents: 4000,
      settled_on: '2026-12-03',
      note: null,
      created_at: at.toISOString(),
    }
    expect(toSettlement(settlementRowSchema.parse(row))).toEqual({
      id: 's1',
      fromId: ME,
      toId: PARTNER,
      amountCents: 4000,
      settledOn: '2026-12-03',
      note: null,
      createdAt: at,
    })
  })

  it('round-trips a pot and a contribution', () => {
    const pot = { id: 'p1', name: 'Japan', targetCents: 500000, targetOn: null, createdAt: at }
    expect(toPot(potRowSchema.parse(potRow(pot, owner)))).toEqual(pot)
    const contribution = {
      id: 'pc1',
      potId: 'p1',
      memberId: PARTNER,
      amountCents: -500,
      addedOn: '2026-12-04',
      note: 'Took some out',
      createdAt: at,
    }
    const row = potContributionRow(contribution, owner)
    expect(row.created_by).toBe(ME)
    expect(toPotContribution(potContributionRowSchema.parse(row))).toEqual(contribution)
  })
})
