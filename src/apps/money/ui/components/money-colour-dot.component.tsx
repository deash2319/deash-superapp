import { cn } from '@/lib/utils'
import type { Accent } from '../../domain/money-accent.entity'

type MoneyColourDotProps = { accent: Accent; className?: string }

/** One of the twelve colours, as a dot. Its name is always written beside it. */
export const MoneyColourDot = ({ accent, className }: MoneyColourDotProps) => (
  <span
    aria-hidden
    data-money-sample={accent}
    className={cn('block size-6 shrink-0 rounded-full bg-primary', className)}
  />
)
