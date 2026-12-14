'use client'

import { HouseIcon, MessageCircleIcon, MessageSquareTextIcon, SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'

type HubNavProps = { apps: readonly { slug: string; name: string }[] }
type HubNavBarsProps = HubNavProps & { pathname: string | null }

const home = { href: '/', label: 'Home', Icon: HouseIcon }
const ask = { href: '/ask', label: 'Ask', Icon: MessageCircleIcon }
const feedback = { href: '/feedback', label: 'Feedback', Icon: MessageSquareTextIcon }
const settings = { href: '/settings', label: 'Settings', Icon: SettingsIcon }

/** Whether a link is the screen being shown; /ask also covers a saved chat and Past chats. */
export const isCurrentHref = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || (href !== '/' && pathname.startsWith(`${href}/`)))

/** A bottom bar on phones and a sidebar from 1024 px; CSS shows one of the two. */
export const HubNavBars = ({ apps, pathname }: HubNavBarsProps) => {
  const current = (href: string) => (isCurrentHref(pathname, href) ? 'page' : undefined)
  const sideLink =
    'flex h-12 items-center rounded-[14px] px-3.5 text-[15px] font-medium aria-[current=page]:bg-(--hub-sidebar-active) aria-[current=page]:font-bold'

  return (
    <>
      <nav
        aria-label="Sidebar"
        className="sticky top-0 hidden h-dvh w-65 shrink-0 flex-col gap-2 overflow-y-auto bg-(--hub-sidebar) px-5 py-8 text-(--hub-sidebar-foreground) lg:flex"
      >
        <p className="hub-serif mb-5 px-3.5 text-[26px] font-semibold">Our Hub</p>
        {[home, ask, ...apps.map((app) => ({ href: `/${app.slug}`, label: app.name }))].map(
          (item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current(item.href)}
              className={sideLink}
            >
              {item.label}
            </Link>
          ),
        )}
        <Link
          href={feedback.href}
          aria-current={current(feedback.href)}
          className={`${sideLink} mt-auto`}
        >
          {feedback.label}
        </Link>
        <Link href={settings.href} aria-current={current(settings.href)} className={sideLink}>
          {settings.label}
        </Link>
      </nav>

      <nav
        aria-label="Bar"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {[home, ask, feedback, settings].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={current(href)}
            className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-(--hub-muted) aria-[current=page]:font-bold aria-[current=page]:text-(--hub-accent)"
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  )
}

/** Reads the address, which a page with a chat's id only knows when it is opened. */
const CurrentHubNav = ({ apps }: HubNavProps) => <HubNavBars apps={apps} pathname={usePathname()} />

/**
 * The hub's links. The address is read inside Suspense, so a screen with an id in its address,
 * like a saved Ask chat, can still be built ahead; until then no link is marked as current.
 */
export const HubNav = ({ apps }: HubNavProps) => (
  <Suspense fallback={<HubNavBars apps={apps} pathname={null} />}>
    <CurrentHubNav apps={apps} />
  </Suspense>
)
