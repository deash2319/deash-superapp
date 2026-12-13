'use client'

import { nextForWhom } from '../../domain/money-receipt.entity'
import type { SplitFor } from '../../domain/money.constants'

type MoneySplitTagProps = {
  forWhom: SplitFor
  payerName: string
  otherName: string
  onChange: (forWhom: SplitFor) => void
}

/** Who one item on the bill is for. A tap moves it on: Both, then the other person, then the payer. */
export const splitTagLabel = (forWhom: SplitFor, payerName: string, otherName: string) => {
  if (forWhom === 'both') return 'Both'
  return forWhom === 'payer' ? payerName : otherName
}

export const MoneySplitTag = ({ forWhom, payerName, otherName, onChange }: MoneySplitTagProps) => {
  const label = splitTagLabel(forWhom, payerName, otherName)
  return (
    <button
      type="button"
      aria-label={`For: ${label}. Tap to change`}
      onClick={() => onChange(nextForWhom(forWhom))}
      className={
        forWhom === 'both'
          ? 'h-9 min-w-16 rounded-full bg-secondary px-3 text-sm font-medium text-secondary-foreground'
          : 'h-9 min-w-16 rounded-full bg-primary px-3 text-sm font-medium text-primary-foreground'
      }
    >
      {label}
    </button>
  )
}
