'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MONEY_PATHS } from '../money-paths.constants'

const VIEWS = [
  { href: MONEY_PATHS.record, label: 'Us' },
  { href: MONEY_PATHS.friends, label: 'Friends' },
] as const

/**
 * Moves between what the two of you owe each other and what friends owe you, both inside
 * Record.
 */
export const MoneyUsSwitch = () => {
  const pathname = usePathname()
  return (
    <nav aria-label="Record" className="flex rounded-full border p-1">
      {VIEWS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className="flex h-11 min-w-0 flex-1 items-center justify-center truncate rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-primary aria-[current=page]:font-bold aria-[current=page]:text-primary-foreground"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
