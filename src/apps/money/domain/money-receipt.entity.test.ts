import { describe, expect, it } from 'vitest'
import {
  forWhomIfOtherPaid,
  nextForWhom,
  splitReceipt,
  type ReceiptLine,
} from './money-receipt.entity'

const singapore = { servicePercent: 10, gstPercent: 9 }

const designBill: ReceiptLine[] = [
  { name: 'Chilli crab', amountCents: 6800, forWhom: 'both' },
  { name: 'Salted egg squid', amountCents: 1800, forWhom: 'both' },
  { name: 'Teh peng x2', amountCents: 560, forWhom: 'both' },
  { name: 'Durian dessert', amountCents: 900, forWhom: 'other' },
  { name: 'Beer', amountCents: 1400, forWhom: 'payer' },
]

describe('splitReceipt', () => {
  it('matches the design: a $137.41 bill where Ash pays you $65.71', () => {
    const split = splitReceipt(designBill, singapore)

    expect(split.subtotalCents).toBe(11460)
    expect(split.totalCents).toBe(13741)
    expect(split.otherOwesCents).toBe(6571)
    expect(split.payerShareCents).toBe(13741 - 6571)
  })

  it('splits an odd-cent shared item without losing a cent', () => {
    const split = splitReceipt([{ name: 'Kopi', amountCents: 101, forWhom: 'both' }], {
      servicePercent: 0,
      gstPercent: 0,
    })
    expect(split.totalCents).toBe(101)
    expect(split.otherOwesCents + split.payerShareCents).toBe(101)
  })

  it('takes a discount off in proportion', () => {
    const split = splitReceipt(
      [
        { name: 'Set lunch', amountCents: 2000, forWhom: 'both' },
        { name: '1-for-1', amountCents: -1000, forWhom: 'both' },
      ],
      { servicePercent: 0, gstPercent: 0 },
    )
    expect(split.totalCents).toBe(1000)
    expect(split.otherOwesCents).toBe(500)
  })

  it('owes nothing for an empty bill', () => {
    expect(splitReceipt([], singapore)).toEqual({
      subtotalCents: 0,
      totalCents: 0,
      otherOwesCents: 0,
      payerShareCents: 0,
    })
  })
})

describe('nextForWhom', () => {
  it('cycles Both → theirs → mine → Both', () => {
    expect(nextForWhom('both')).toBe('other')
    expect(nextForWhom('other')).toBe('payer')
    expect(nextForWhom('payer')).toBe('both')
  })
})

describe('forWhomIfOtherPaid', () => {
  it('leaves each person with what they had when the payer changes', () => {
    expect(forWhomIfOtherPaid('payer')).toBe('other')
    expect(forWhomIfOtherPaid('other')).toBe('payer')
    expect(forWhomIfOtherPaid('both')).toBe('both')
    const swapped = designBill.map((line) => ({
      ...line,
      forWhom: forWhomIfOtherPaid(line.forWhom),
    }))
    expect(splitReceipt(swapped, singapore).payerShareCents).toBe(
      splitReceipt(designBill, singapore).otherOwesCents,
    )
  })
})
