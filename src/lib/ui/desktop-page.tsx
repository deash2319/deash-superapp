import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type DesktopPageProps = {
  title: string
  /** The app's own type for the title. */
  titleClassName?: string
  /** Beside the title, such as totals. */
  extra?: ReactNode
  /** At the right end of the header: the screen's one main action. */
  action?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * A desktop screen's frame (ADR-0021): `data-desktop` on its main, so the shell gives it the full
 * width, and a header with the title, anything beside it and its action.
 */
export const DesktopPage = ({
  title,
  titleClassName = 'type-title font-bold',
  extra,
  action,
  children,
  className,
}: DesktopPageProps) => (
  <main
    data-desktop
    className={cn(
      'flex flex-1 flex-col gap-5 px-8 pt-[calc(2.5rem+var(--theme-pill-room,0px))] pb-8',
      className,
    )}
  >
    <header className="flex flex-wrap items-center gap-x-7 gap-y-4">
      <h1 className={titleClassName}>{title}</h1>
      {extra}
      {action && <div className="ml-auto">{action}</div>}
    </header>
    {children}
  </main>
)

type DesktopTotalsProps = {
  label: string
  items: readonly { value: ReactNode; label: string }[]
  /** The app's own type for the figures. */
  valueClassName?: string
}

/** Totals beside a desktop title: "$4,080 paid", "12 seated". */
export const DesktopTotals = ({
  label,
  items,
  valueClassName = 'type-heading',
}: DesktopTotalsProps) => (
  <dl aria-label={label} className="flex gap-7">
    {items.map((item) => (
      <div key={item.label} className="flex flex-row-reverse items-baseline gap-1.5">
        <dt className="text-[13px] text-muted-foreground">{item.label}</dt>
        <dd className={valueClassName}>{item.value}</dd>
      </div>
    ))}
  </dl>
)
