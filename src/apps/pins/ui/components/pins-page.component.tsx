import type { ComponentProps, ReactNode } from 'react'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { cn } from '@/lib/utils'

/** A screen of words in the phone column, clear of the clock at the top and the bar below. */
export const PinsPage = ({ className, children, ...props }: ComponentProps<'main'>) => (
  <main
    data-glass-panel="page"
    className={cn(
      'mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))]',
      className,
    )}
    {...props}
  >
    {children}
    <AllAppsLink />
  </main>
)

type PinsTitleProps = { children: ReactNode; level?: 1 | 2; className?: string }

/** A name or title in the serif. */
export const PinsTitle = ({ children, level = 1, className }: PinsTitleProps) => {
  const Heading = level === 1 ? 'h1' : 'h2'
  return (
    <Heading
      className={cn(
        'font-(family-name:--pins-serif) leading-[1.05] font-light tracking-tight wrap-anywhere',
        level === 1 ? 'text-4xl' : 'text-2xl',
        className,
      )}
    >
      {children}
    </Heading>
  )
}

/** One fact: its name on the left, what it is on the right, over a thin line. */
export const PinsFact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[5.5rem_1fr] gap-3 border-b py-3 text-[15px]">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="min-w-0 wrap-anywhere">{children}</dd>
  </div>
)

/** A small action written out and underlined, with a full-size place to tap. */
export const PinsTextButton = ({ className, ...props }: ComponentProps<'button'>) => (
  <button
    type="button"
    className={cn(
      '-my-2 inline-flex min-h-11 items-center self-start text-[15px] underline decoration-1 underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 disabled:opacity-50',
      className,
    )}
    {...props}
  />
)
