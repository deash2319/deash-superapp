import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Text stays 16px so iOS does not zoom the page on focus. */
export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input
    className={cn(
      'h-12 w-full rounded-md border border-input bg-background px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive',
      className,
    )}
    {...props}
  />
)
