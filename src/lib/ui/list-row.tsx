import { Slot } from 'radix-ui'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ListRowProps = {
  title: string
  subtitle?: string
  /** Shows all of a long subtitle on more lines, for one that holds an amount of money. */
  isSubtitleWhole?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  /** Wraps the row in the given link or button, which makes the whole row tappable. */
  asChild?: boolean
  children?: ReactNode
  className?: string
}

export const ListRow = ({
  title,
  subtitle,
  isSubtitleWhole = false,
  leading,
  trailing,
  asChild,
  children,
  className,
}: ListRowProps) => {
  const Component = asChild ? Slot.Root : 'div'
  return (
    <Component
      className={cn(
        'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:bg-accent',
        asChild && 'active:bg-accent',
        className,
      )}
    >
      {asChild && <Slot.Slottable>{children}</Slot.Slottable>}
      {leading}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{title}</span>
        {subtitle && (
          <span className={cn('type-caption', !isSubtitleWhole && 'truncate')}>{subtitle}</span>
        )}
      </span>
      {trailing}
    </Component>
  )
}
