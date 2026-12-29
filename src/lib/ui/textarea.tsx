import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Several lines of text, looking like `Input`. Text stays 16px so iOS does not zoom. */
export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => (
  <textarea
    className={cn(
      'w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
      className,
    )}
    {...props}
  />
)
