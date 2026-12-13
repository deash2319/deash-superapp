import { describe, expect, it } from 'vitest'
import { createMockMoneyContainer } from './money.container'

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
