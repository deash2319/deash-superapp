import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type WeddingDesktopPageProps = {
  title: string
  /** Beside the title, such as totals. */
  extra?: ReactNode
  /** At the right end of the header, such as "+ Add expense". */
  action?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * A desktop screen's frame (ADR-0021): `data-desktop` on its main, so the shell gives it the full
 * width, and a header with the title, anything beside it and its action.
 */
export const WeddingDesktopPage = ({
  title,
  extra,
  action,
  children,
  className,
}: WeddingDesktopPageProps) => (
  <main
    data-desktop
    className={cn(
      'flex flex-1 flex-col gap-5 px-8 pt-[calc(2.5rem+var(--theme-pill-room,0px))] pb-8',
      className,
    )}
  >
    <header className="flex flex-wrap items-center gap-x-7 gap-y-4">
      <h1 className="wedding-display text-[40px] leading-none font-semibold">{title}</h1>
      {extra}
      {action && <div className="ml-auto">{action}</div>}
    </header>
    {children}
  </main>
)

/** Totals beside a desktop title: "$4,080 paid", "12 seated". */
export const WeddingDesktopTotals = ({
  label,
  items,
}: {
  label: string
  items: readonly { value: ReactNode; label: string }[]
}) => (
  <dl aria-label={label} className="flex gap-7">
    {items.map((item) => (
      <div key={item.label} className="flex flex-row-reverse items-baseline gap-1.5">
        <dt className="text-[13px] text-muted-foreground">{item.label}</dt>
        <dd className="wedding-display text-[26px] leading-none font-semibold">{item.value}</dd>
      </div>
    ))}
  </dl>
)

/** The table look shared by the desktop lists. */
export const DESKTOP_TABLE = {
  frame: 'overflow-x-auto rounded-[14px] border border-input bg-card',
  table: 'w-full text-left text-sm',
  head: 'bg-secondary text-xs text-muted-foreground',
  th: 'px-2 py-2.5 font-semibold first:pl-4 last:pr-4',
  row: 'border-b last:border-0',
  cell: 'px-2 py-1 first:pl-4 last:pr-4',
  rowButton:
    'min-h-11 rounded-md text-left text-[15px] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
} as const
