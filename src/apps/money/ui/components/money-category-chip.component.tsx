import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type MoneyCategoryChipProps = ComponentProps<'button'> & {
  icon?: string | null
  children: ReactNode
}

/** One category to tap, in the bill form and in Settings. */
export const MoneyCategoryChip = ({
  icon,
  children,
  className,
  ...props
}: MoneyCategoryChipProps) => (
  <button
    type="button"
    className={cn(
      'flex min-h-11 max-w-full min-w-11 items-center gap-2 rounded-md border border-input px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground',
      className,
    )}
    {...props}
  >
    {icon && (
      <span aria-hidden className="text-lg">
        {icon}
      </span>
    )}
    <span className="min-w-0 break-words">{children}</span>
  </button>
)
