import { cn } from '@/lib/utils'
import { formatSigned } from '../../domain/money-amount.entity'

/** An amount that goes either way: plus comes to you, minus is yours to pay, in red. */
export const MoneySignedAmount = ({ cents, className }: { cents: number; className?: string }) => (
  <span
    className={cn('font-semibold whitespace-nowrap', cents < 0 && 'text-destructive', className)}
  >
    {formatSigned(cents)}
  </span>
)
