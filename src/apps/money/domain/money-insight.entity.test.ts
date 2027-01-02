import { describe, expect, it } from 'vitest'
import type { MoneyCategory } from './money-category.entity'
import { mineInsights, repeatCharges } from './money-insight.entity'
import type { MoneyTransaction } from './money-transaction.entity'

const today = new Date(2026, 10, 28)

const category = (id: string, budget: number | null = null): MoneyCategory => ({
  id,
  ownerId: 'me',
  name: id.charAt(0).toUpperCase() + id.slice(1),
  icon: null,
  parentId: null,
  monthlyBudgetCents: budget,
  position: 0,
  split: null,
})

let seq = 0
const charge = (
  spentOn: string,
  categoryId: string | null,
  amountCents: number,
  description = 'SHOP',
): MoneyTransaction => ({
  id: `t${(seq += 1)}`,
  ownerId: 'me',
  spentOn,
  description,
  amountCents,
  kind: 'spend',
  categoryId,
  note: null,
  source: 'app',
  sourceRef: null,
  createdAt: new Date(2026, 10, 1),
})

describe('repeatCharges', () => {
  it('finds the same merchant and amount last month and this month', () => {
    const rows = [
      charge('2026-10-02', 'subscriptions', 1198, 'Spotify P1A2'),
      charge('2026-11-02', 'subscriptions', 1198, 'Spotify Q9Z8'),
      charge('2026-11-04', 'food', 450, 'KOPITIAM'),
      charge('2026-10-04', 'food', 500, 'KOPITIAM'),
    ]
    expect(repeatCharges(rows, '2026-11').map(({ description }) => description)).toEqual([
      'Spotify Q9Z8',
    ])
  })
})

describe('mineInsights', () => {
  it('puts over budget first, then the biggest rise, then charges to sort, then repeats', () => {
    const insights = mineInsights({
      me: 'me',
      month: '2026-11',
      today,
      categories: [category('food', 60000), category('shopping'), category('subscriptions')],
      transactions: [
        charge('2026-11-03', 'food', 64000),
        charge('2026-10-03', 'shopping', 37200),
        charge('2026-11-03', 'shopping', 51200),
        charge('2026-11-05', null, 3855, 'FAIRPRICE'),
        charge('2026-10-02', 'subscriptions', 1198, 'Spotify'),
        charge('2026-11-02', 'subscriptions', 1198, 'Spotify'),
      ],
    })

    expect(insights.map(({ text }) => text)).toEqual([
      'Food is $40 over its $600 budget.',
      'Shopping is up $140 on October.',
      '1 charge needs a category.',
    ])
  })

  it('says nothing when nothing stands out', () => {
    expect(
      mineInsights({
        me: 'me',
        month: '2026-11',
        today,
        categories: [category('food')],
        transactions: [charge('2026-11-03', 'food', 1000)],
      }),
    ).toEqual([])
  })
})
