import Link from 'next/link'

const VIEWS = [
  { href: '/wedding/guests', label: 'Guest list' },
  { href: '/wedding/guests/dinner', label: 'Dinner plan' },
  { href: '/wedding/guests/groups', label: 'Groups' },
] as const

/** Switches the Guests tab between the full list, the dinner plan and the groups. */
export const WeddingGuestViews = ({ current }: { current: (typeof VIEWS)[number]['href'] }) => (
  <nav aria-label="Guest views" className="px-6 pb-2">
    <div className="flex rounded-full bg-secondary p-1">
      {VIEWS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? 'page' : undefined}
          className="flex h-10 flex-1 items-center justify-center rounded-full text-sm font-medium text-muted-foreground aria-[current=page]:bg-background aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
        >
          {label}
        </Link>
      ))}
    </div>
  </nav>
)
