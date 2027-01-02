import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A screen in the phone column: white space round it, clear of the sun and moon pill. */
export const NookPage = ({ className, ...props }: ComponentProps<'main'>) => (
  <main
    className={cn(
      'flex flex-1 flex-col px-6 pt-[calc(0.75rem+var(--theme-pill-room,0px))] lg:pb-10',
      className,
    )}
    {...props}
  />
)

/**
 * The top of a page in the book's own colour, edge to edge and up under the phone's clock. In the
 * middle of a laptop's window it is a panel with round corners.
 */
export const NookHero = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div
    className={cn(
      '-mt-[env(safe-area-inset-top)] bg-(--nook-cover) px-6 pt-[calc(0.5rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] text-(--nook-cover-ink) lg:mt-4 lg:rounded-xl',
      className,
    )}
  >
    {children}
  </div>
)
