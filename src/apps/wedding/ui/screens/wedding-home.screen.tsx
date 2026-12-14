import { SettingsIcon } from 'lucide-react'
import Link from 'next/link'

/**
 * Kept here rather than read from the shell's tab list: the shell is a client module, and a
 * server screen that imports a value from it gets a client reference, not the array.
 */
const SECTIONS = [
  { href: '/wedding/guests', label: 'Guests' },
  { href: '/wedding/seating', label: 'Seating' },
  { href: '/wedding/expenses', label: 'Expenses' },
  { href: '/wedding/vendors', label: 'Vendors' },
  { href: '/wedding/todo', label: 'To-do' },
] as const

/** The countdown header and a card for each part of the planner. */
export const WeddingHomeScreen = () => (
  <main className="flex flex-1 flex-col">
    <header className="relative bg-(--wedding-hero) px-6 pt-[calc(2.75rem+env(safe-area-inset-top))] pb-9 text-center text-(--wedding-on-hero)">
      <Link
        href="/wedding/settings"
        aria-label="Settings"
        className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-3 flex size-11 items-center justify-center rounded-full text-(--wedding-on-hero-muted)"
      >
        <SettingsIcon aria-hidden className="size-5" />
      </Link>
      <p className="text-xs tracking-[0.16em] text-(--wedding-on-hero-muted) uppercase">
        Our wedding
      </p>
      <h1 className="wedding-display mt-3 text-3xl font-medium">Wedding Planner</h1>
    </header>
    <nav aria-label="Planner" className="flex flex-col px-6 pt-3">
      {SECTIONS.map(({ href, label }) => (
        <Link key={href} href={href} className="flex min-h-[76px] items-center border-b">
          <span className="wedding-display text-[22px] font-semibold">{label}</span>
        </Link>
      ))}
    </nav>
  </main>
)
