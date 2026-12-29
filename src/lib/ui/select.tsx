import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** The phone's own picker, looking like `Input`. Text stays 16px so iOS does not zoom. */
export const Select = ({ className, ...props }: ComponentProps<'select'>) => (
  <select
    className={cn(
      'h-12 w-full rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
      className,
    )}
    {...props}
  />
)
