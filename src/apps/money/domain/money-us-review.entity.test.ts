import { describe, expect, it } from 'vitest'
import { testBill } from './money-shared-expense.fixture'
import type { Settlement } from './money-shared-expense.entity'
import { paidBack, shareWords, splitKindOf, usReview } from './money-us-review.entity'

const paid = (amountCents: number, overrides: Partial<Settlement> = {}): Settlement => ({
  id: 'pay',
  fromId: 'ash',
  toId: 'me',
  amountCents,
  settledOn: '2026-12-31',
  note: null,
  createdAt: new Date(2026, 11, 31),
  ...overrides,
})

const ramen = testBill('Ramen', { amountCents: 4200, otherOwesCents: 2100, otherOwesPercent: 50 })
const bubbleTea = testBill('Bubble tea', {
  amountCents: 1160,
  otherOwesCents: 580,
  otherOwesPercent: 50,
  paidBy: 'ash',
  spentOn: '2026-12-09',
})
const power = testBill('Power', { amountCents: 12_000, otherOwesCents: 4200, otherOwesPercent: 35 })
const shopee = testBill('Shopee', { amountCents: 4000, otherOwesCents: 2500 })
const steamboat = testBill('Steamboat', {
  amountCents: 3777,
  otherOwesCents: 1439,
  scanId: 'scan',
  servicePercent: 10,
  gstPercent: 9,
})

describe('estimates in the review', () => {
  it('counts the overseas bills whose card amount nobody typed yet', () => {
    const yen = { currency: 'JPY', amount: 3200, rate: 125, isEstimate: true } as const
    const bills = [
      testBill('ramen', { overseas: yen }),
      testBill('hotel', { overseas: { ...yen, isEstimate: false } }),
      testBill('settled', { overseas: yen, settledBy: 'paid' }),
      testBill('lunch'),
    ]
    expect(usReview('me', bills, []).estimateCount).toBe(1)
  })
})

describe('usReview', () => {
  it('groups every open bill by how it was split, from your side', () => {
    const review = usReview('me', [ramen, bubbleTea, power, shopee, steamboat], [])
    expect(
      review.groups.map(({ kind, myPercent, totalCents, bills }) => [
        kind,
        myPercent,
        totalCents,
        bills.map(({ expense, owedCents }) => [expense.description, owedCents]),
      ]),
    ).toEqual([
      [
        'percent',
        50,
        5360,
        [
          ['Bubble tea', -580],
          ['Ramen', 2100],
        ],
      ],
      ['percent', 65, 12_000, [['Power', 4200]]],
      ['exact', null, 4000, [['Shopee', 2500]]],
      ['items', null, 3777, [['Steamboat', 1439]]],
    ])
    expect(review).toMatchObject({ netCents: 9659, adjustmentCents: 0, unsortedCount: 5 })
  })

  it('means the same 65/35 whoever paid', () => {
    const theirs = testBill('Water', {
      amountCents: 1000,
      otherOwesCents: 650,
      otherOwesPercent: 65,
      paidBy: 'ash',
    })
    const [group, ...rest] = usReview('me', [power, theirs], []).groups
    expect(group).toMatchObject({ myPercent: 65, totalCents: 13_000 })
    expect(rest).toEqual([])
  })

  it('reads bills from before percentages by what they say', () => {
    const half = testBill('Half', { amountCents: 101, otherOwesCents: 50 })
    const all = testBill('All', { amountCents: 500, otherOwesCents: 500 })
    const mine = testBill('Mine', { amountCents: 500, otherOwesCents: 0, paidBy: 'ash' })
    expect(usReview('me', [half, all, mine], []).groups.map(({ myPercent }) => myPercent)).toEqual([
      50, 0,
    ])
  })

  it('leaves out settled bills of any month, and adds up through Adjustments', () => {
    const settled = { ...ramen, settledBy: 'pay', otherOwesCents: 2600 }
    const review = usReview('me', [settled, power], [paid(2100)])
    expect(review.groups).toHaveLength(1)
    // Ramen was changed by $5.00 after it was settled.
    expect(review).toMatchObject({ netCents: 4700, adjustmentCents: 500, openIds: ['Power'] })
  })

  it('shows a part payment as an adjustment', () => {
    expect(usReview('me', [ramen], [paid(1000)])).toMatchObject({
      netCents: 1100,
      adjustmentCents: -1000,
    })
  })
})

describe('shareWords', () => {
  it('says how a bill was split, your side first', () => {
    const words = [ramen, power, shopee, steamboat].map((bill) =>
      shareWords(splitKindOf(bill, 'me')),
    )
    expect(words).toEqual(['50/50', '65/35', 'exact amounts', 'by item'])
    expect(shareWords(splitKindOf(power, 'ash'))).toBe('35/65')
  })
})

describe('paidBack', () => {
  it('lists payments newest first with the bills each settled', () => {
    const settled = { ...ramen, settledBy: 'pay' }
    const later = paid(10, { id: 'later', settledOn: '2027-01-01' })
    expect(
      paidBack([settled, power], [paid(2100), later]).map(({ settlement, bills }) => [
        settlement.id,
        bills.map(({ id }) => id),
      ]),
    ).toEqual([
      ['later', []],
      ['pay', ['Ramen']],
    ])
  })
})
