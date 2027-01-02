import { describe, expect, it, vi } from 'vitest'
import { createFakeSupabase } from '../infrastructure/money-supabase.fake'
import {
  createDatabaseMoneyContainer,
  createMockMoneyContainer,
  createSupabaseMoneyContainer,
  type MoneyServerActions,
} from './money.container'

const today = new Date(2026, 11, 20)

describe('createMockMoneyContainer', () => {
  it('runs every action on the sample data, and changes show in the overview', async () => {
    const app = createMockMoneyContainer('sample', today)
    const before = await app.getOverview({ month: '2026-12', today })
    const loose = before.mine.transactions.find(({ categoryId }) => categoryId === null)
    const food = before.mineCategories.find(({ name }) => name === 'Food')
    expect(loose && food).toBeTruthy()
    await app.categoriseTransaction({
      transactionId: loose?.id ?? '',
      categoryId: food?.id ?? '',
      remember: false,
    })
    const after = await app.getOverview({ month: '2026-12', today })
    expect(after.mine.needsCategoryCount).toBe(0)
  })

  it('starts empty when asked', async () => {
    const app = createMockMoneyContainer('empty', today)
    const overview = await app.getOverview({ month: '2026-12', today })
    expect(overview.us.expenses).toHaveLength(0)
    expect(overview.balanceCents).toBe(0)
  })

  it('reads a receipt photo with the sample reader', async () => {
    const app = createMockMoneyContainer('sample', today)
    const result = await app.readReceipt({ mimeType: 'image/jpeg', base64: 'abcd' })
    expect(result.ok && result.value.lines).toHaveLength(5)
  })
})

describe('who owes whom', () => {
  /** The same made-up numbers on every run, so a failure can be repeated. */
  const numbersFrom = (seed: number) => {
    let state = seed
    return (below: number) => {
      state = (state * 48_271) % 2_147_483_647
      return state % below
    }
  }

  it('matches the bills and payments on screen after any mix of adds, edits and deletes', async () => {
    const next = numbersFrom(2712)
    const app = createMockMoneyContainer('empty', today)
    const people = ['mock-me', 'mock-partner']
    const pick = <T>(list: readonly T[]) => list[next(list.length)] as T
    const look = () => app.getOverview({ month: '2026-12', today })
    let friendsOwe = 0
    let paidTotal = 0

    for (let step = 0; step < 300; step += 1) {
      const before = await look()
      const bill = before.us.expenses.length > 0 ? pick(before.us.expenses) : null
      const action = next(10)
      if (action === 0 && bill) {
        await app.deleteSharedExpense(bill.id)
      } else if (action === 1) {
        const { balanceCents } = before
        const settles = before.review.openIds
        const amountCents = Math.abs(balanceCents)
        const whole = { id: `pay-${step}`, amountCents, balanceCents, settles }
        const paid = await app.settleUp({ ...whole, settledOn: '2026-12-15', note: null })
        if (paid.ok) paidTotal -= balanceCents
        expect(paid.ok).toBe(amountCents > 0 || settles.length > 0)
        expect(await look()).toMatchObject({ balanceCents: 0, review: { openIds: [] } })
      } else if (action === 2) {
        // What friends owe never touches the balance between the two of you.
        const id = `friends-${step}`
        const owesCents = 1 + next(9999)
        const saved = await app.saveFriendBill({
          id,
          isNew: true,
          spentOn: '2026-12-10',
          description: 'Hotpot',
          note: null,
          amountCents: owesCents,
          present: ['robin'],
          payer: { kind: 'member', id: pick(people) },
          exact: null,
          newFriends: [{ id: 'robin', name: 'Robin' }],
          seen: null,
        })
        expect(saved.ok).toBe(true)
        friendsOwe += owesCents
        expect((await look()).balanceCents).toBe(before.balanceCents)
      } else {
        const saved = await app.saveSharedExpense({
          id: action === 3 && bill ? bill.id : `bill-${step}`,
          isNew: !(action === 3 && bill),
          spentOn: '2026-12-10',
          description: `Bill ${step}`,
          amountCents: 1 + next(500_000),
          overseas: null,
          categoryId: null,
          paidBy: pick(people),
          splitMode: pick(['percent', 'half', 'all-theirs', 'all-mine', 'custom'] as const),
          customCents: 1,
          percentSplit: { personId: pick(people), percent: next(10_001) / 100 },
          note: null,
        })
        expect(saved.ok).toBe(true)
      }

      const { balanceCents, friends, review, us } = await look()
      const listed = us.expenses.reduce(
        (total, { paidBy, otherOwesCents }) =>
          total + (paidBy === 'mock-me' ? otherOwesCents : -otherOwesCents),
        0,
      )
      expect(balanceCents).toBe(listed + paidTotal)
      // What the review lists always adds up to what is owed.
      const open = review.groups.flatMap(({ bills }) => bills.map(({ owedCents }) => owedCents))
      expect(open.reduce((a, b) => a + b, review.adjustmentCents)).toBe(balanceCents)
      expect(us.totalCents).toBe(us.mePaidCents + us.partnerPaidCents)
      expect(friends.toComeCents + friends.partnerNetCents).toBe(friendsOwe)
    }
  })
})

describe('createSupabaseMoneyContainer', () => {
  it('runs the use cases on Supabase repositories for this household', async () => {
    const fake = createFakeSupabase()
    const app = createSupabaseMoneyContainer(fake.client, {
      householdId: 'household-1',
      people: { me: { id: 'user-me', name: 'Deon' }, partner: null },
    })
    await app.savePot({ id: null, name: 'Japan', targetCents: 100000, targetOn: null })
    expect(fake.rows('money.pots')).toEqual([
      expect.objectContaining({
        name: 'Japan',
        household_id: 'household-1',
        created_by: 'user-me',
      }),
    ])
  })
})

describe('createDatabaseMoneyContainer', () => {
  it('sends today as the phone’s wall-clock time and reads receipts in the browser first', async () => {
    const getOverview = vi.fn().mockResolvedValue('overview')
    const reader = vi.fn()
    const actions = { getOverview } as unknown as MoneyServerActions
    const app = createDatabaseMoneyContainer(actions, reader)
    expect(await app.getOverview({ month: '2026-12', today })).toBe('overview')
    expect(getOverview).toHaveBeenCalledWith({ month: '2026-12', today: '2026-12-20T00:00:00' })
    const result = await app.readReceipt({ mimeType: 'image/gif' as never, base64: 'x' })
    expect(result.ok).toBe(false)
    expect(reader).not.toHaveBeenCalled()
  })
})
