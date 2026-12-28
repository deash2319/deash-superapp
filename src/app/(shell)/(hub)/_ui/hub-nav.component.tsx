'use client'

import { HouseIcon, MessageCircleIcon, MessageSquareTextIcon, SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'
import { isCurrentHref } from '@/lib/ui/app-sidebar'

const LINKS = [
  { href: '/', label: 'Home', Icon: HouseIcon },
  { href: '/ask', label: 'Ask', Icon: MessageCircleIcon },
  { href: '/feedback', label: 'Feedback', Icon: MessageSquareTextIcon },
  { href: '/settings', label: 'Settings', Icon: SettingsIcon },
]

/** The hub's bottom bar on phones. From 1024 px the shared sidebar takes its place (ADR-0021). */
export const HubNavBar = ({ pathname }: { pathname: string | null }) => (
  <nav
    aria-label="Bar"
    data-hub-bar
    className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
  >
    {LINKS.map(({ href, label, Icon }) => (
      <Link
        key={href}
        href={href}
        aria-current={isCurrentHref(pathname, href) ? 'page' : undefined}
        className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-(--hub-muted) aria-[current=page]:font-bold aria-[current=page]:text-(--hub-accent)"
      >
        <Icon aria-hidden className="size-5" />
        {label}
      </Link>
    ))}
  </nav>
)

/** Reads the address, which a page with a chat's id only knows when it is opened. */
const CurrentHubNavBar = () => <HubNavBar pathname={usePathname()} />

/**
 * The hub's links on phones. The address is read inside Suspense, so a screen with an id in its
 * address, like a saved Ask chat, can still be built ahead; until then no link is marked as current.
 */
export const HubNav = () => (
  <Suspense fallback={<HubNavBar pathname={null} />}>
    <CurrentHubNavBar />
  </Suspense>
)
