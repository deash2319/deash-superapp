import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type HubWidgetCardProps = {
  /** The small heading at the top; leave it out when the content names itself. */
  title?: string
  /** Makes the whole card one link. */
  href?: string
  /** The hub's plum card in Classic, for the one thing to see first. */
  isHero?: boolean
  /** Goes beside the heading, such as a key or a switch. Not with `href`. */
  action?: ReactNode
  className?: string
  children: ReactNode
}

/**
 * The surface every widget sits on. `hub-surface` (shell.theme.css) gives it the colours, corners
 * and glass of the style in use, so a widget works in both without knowing which one it is in.
 */
export const HubWidgetCard = ({
  title,
  href,
  isHero = false,
  action,
  className,
  children,
}: HubWidgetCardProps) => {
  const surface = cn(
    'hub-surface flex h-full flex-col px-5 py-4.5 lg:p-6',
    isHero && 'hub-surface-hero',
    className,
  )
  const heading = title && (
    <h2 className="text-xs font-medium tracking-wider text-(--hub-surface-muted) uppercase">
      {title}
    </h2>
  )
  if (href) {
    return (
      <Link
        href={href}
        className={cn(surface, 'outline-none focus-visible:ring-3 focus-visible:ring-ring')}
      >
        {heading}
        {children}
      </Link>
    )
  }
  return (
    <section className={surface}>
      {(heading || action) && (
        <div className="flex items-center justify-between gap-3">
          {heading}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
