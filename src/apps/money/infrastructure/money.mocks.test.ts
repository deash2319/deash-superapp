import { describe, expect, it } from 'vitest'
import { createMemoryCategoryRepository } from '../application/money-category.memory-repository'
import { getOverview } from '../application/money-get-overview.use-case'
import { createMemoryFriendRepositories } from '../application/money-friend.memory-repository'
import { createMemoryMerchantRuleRepository } from '../application/money-merchant-rule.memory-repository'
import { createMemoryPotRepository } from '../application/money-pot.memory-repository'
import { createMemorySettlementRepository } from '../application/money-settlement.memory-repository'
import { createMemorySharedExpenseRepository } from '../application/money-shared-expense.memory-repository'
import { createMemorySplitPresetRepository } from '../application/money-split-preset.memory-repository'
import { createMemoryTransactionRepository } from '../application/money-transaction.memory-repository'
import { monthOf } from '../domain/money-month.entity'
import {
  createEmptyMoneySeed,
  createMoneyMocks,
  MOCK_PEOPLE,
  MOCK_RECEIPT,
  mockReceiptReader,
  type MoneySeed,
} from './money.mocks'

const overviewOf = (seed: MoneySeed, today: Date) =>
  getOverview({
    people: seed.people,
    categories: createMemoryCategoryRepository(seed.people.me.id, seed.categories),
    transactions: createMemoryTransactionRepository(seed.people.me.id, seed.transactions),
    rules: createMemoryMerchantRuleRepository(seed.people.me.id, seed.rules),
    expenses: createMemorySharedExpenseRepository(seed.expenses),
    settlements: createMemorySettlementRepository(seed.settlements),
    pots: createMemoryPotRepository({ pots: seed.pots, contributions: seed.contributions }),
    ...createMemoryFriendRepositories(seed.friends),
    presets: createMemorySplitPresetRepository(seed.splitPresets),
  })({ month: monthOf(today), today })

describe('createMoneyMocks', () => {
  const today = new Date(2026, 11, 20)

  it('adds up to the design: $2,318 in Mine, Ash owes $410, the pot is 31% there', async () => {
    const overview = await overviewOf(createMoneyMocks(today), today)
    expect(overview.mine.totalCents).toBe(231_800)
    expect(overview.balanceCents).toBe(41_000)
    expect(overview.us.totalCents).toBe(214_000)
    expect(overview.pots[0]?.progress).toMatchObject({ percent: 31, monthlyNeededCents: 115_000 })
  })

  it('has a tip for each kind the design shows', async () => {
    const overview = await overviewOf(createMoneyMocks(today), today)
    expect(overview.insights.map(({ text }) => text)).toEqual([
      'Food is $40 over its $400 budget.',
      'Shopping is up $140 on November.',
      '1 charge needs a category.',
    ])
  })

  it('keeps Ash’s private charge and category out of your view', async () => {
    const overview = await overviewOf(createMoneyMocks(today), today)
    expect(overview.mine.transactions.some(({ description }) => description === 'Sephora')).toBe(
      false,
    )
    expect(overview.mineCategories.some(({ name }) => name === 'Gifts')).toBe(false)
  })

  it('has friends who owe you, one you owe, and one who owes Ash', async () => {
    const { friends } = await overviewOf(createMoneyMocks(today), today)
    expect(friends).toMatchObject({ toComeCents: 9000, toPayCents: 1500, partnerNetCents: 1400 })
    expect(friends.accounts.map(({ friend, netCents }) => [friend.name, netCents])).toEqual([
      ['Kit', -1500],
      ['Robin', 7000],
      ['Sam', 2000],
      ['Alex', 0],
    ])
  })

  it('never dates a charge after today, even on the 1st', async () => {
    const first = new Date(2026, 11, 1)
    const seed = createMoneyMocks(first)
    expect(seed.transactions.every(({ spentOn }) => spentOn <= '2026-12-01')).toBe(true)
  })
})

describe('createEmptyMoneySeed', () => {
  it('starts with the default categories and nothing spent', async () => {
    const today = new Date(2026, 11, 20)
    const overview = await overviewOf(createEmptyMoneySeed(), today)
    expect(overview.mine.totalCents).toBe(0)
    expect(overview.mineCategories.map(({ name }) => name)).toContain('Food')
    expect(overview.usCategories.map(({ name }) => name)).toContain('Wedding')
    expect(overview.people).toEqual(MOCK_PEOPLE)
  })
})

describe('mockReceiptReader', () => {
  it('reads the design’s receipt', async () => {
    expect(await mockReceiptReader({ mimeType: 'image/jpeg', base64: 'abcd' })).toEqual({
      ok: true,
      value: MOCK_RECEIPT,
    })
  })
})
