import type { SplitFor } from './money.constants'

export type ReceiptLine = { name: string; amountCents: number; forWhom: SplitFor }

export type ReceiptSplit = {
  subtotalCents: number
  totalCents: number
  /** What the person who didn't pay owes the one who did. */
  otherOwesCents: number
  payerShareCents: number
}

/** Tapping an item's tag moves it on: Both → theirs → mine → Both. */
export const nextForWhom = (forWhom: SplitFor): SplitFor => {
  if (forWhom === 'both') return 'other'
  if (forWhom === 'other') return 'payer'
  return 'both'
}

/** Who had an item once the other person turns out to have paid: what they had stays theirs. */
export const forWhomIfOtherPaid = (forWhom: SplitFor): SplitFor => {
  if (forWhom === 'both') return 'both'
  return forWhom === 'payer' ? 'other' : 'payer'
}

/**
 * Splits an itemised bill. Service charge is added first and GST on top of it, as in
 * Singapore, and both are shared in proportion to what each person had. Rounding happens
 * once, at the end, so the two shares always add up to the bill.
 */
export const splitReceipt = (
  lines: readonly ReceiptLine[],
  rates: { servicePercent: number; gstPercent: number },
): ReceiptSplit => {
  const factor = (1 + rates.servicePercent / 100) * (1 + rates.gstPercent / 100)
  const subtotalCents = lines.reduce((total, line) => total + line.amountCents, 0)
  // In half-cents, so a shared item with an odd number of cents splits exactly.
  const otherHalfCents = lines.reduce((total, line) => {
    if (line.forWhom === 'both') return total + line.amountCents
    if (line.forWhom === 'other') return total + 2 * line.amountCents
    return total
  }, 0)
  const totalCents = Math.max(0, Math.round(subtotalCents * factor))
  const otherOwesCents = Math.min(
    totalCents,
    Math.max(0, Math.round((otherHalfCents / 2) * factor)),
  )
  return {
    subtotalCents,
    totalCents,
    otherOwesCents,
    payerShareCents: totalCents - otherOwesCents,
  }
}
