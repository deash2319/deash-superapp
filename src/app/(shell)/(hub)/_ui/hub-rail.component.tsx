'use client'

import { HouseIcon, MessageCircleIcon, MessageSquareTextIcon, SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { isCurrentHref, type SidebarApp } from '@/lib/ui/app-sidebar'

type RailLinkProps = { href: string; label: string; icon: ReactNode; pathname: string | null }

const RailLink = ({ href, label, icon, pathname }: RailLinkProps) => (
  <Link
    href={href}
    aria-current={isCurrentHref(pathname, href) ? 'page' : undefined}
    className="flex min-h-13 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl text-[13px] text-(--hub-muted) outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring aria-[current=page]:bg-secondary aria-[current=page]:font-semibold aria-[current=page]:text-(--hub-ink) [&_svg]:size-5.5"
  >
    {icon}
    {label}
  </Link>
)

type HubRailProps = { apps: readonly SidebarApp[]; pathname: string | null }

/**
 * The slim glass sidebar: the same links as the shared one (ADR-0021), an icon over a short name.
 * Only the hub has it, and `hub-glass.css` shows it in Glass from 1024 px in the other's place.
 */
export const HubRailBar = ({ apps, pathname }: HubRailProps) => (
  <nav aria-label="Hub sidebar" className="hub-rail">
    <RailLink href="/" label="Home" icon={<HouseIcon aria-hidden />} pathname={pathname} />
    <RailLink
      href="/ask"
      label="Ask"
      icon={<MessageCircleIcon aria-hidden />}
      pathname={pathname}
    />
    <hr className="mx-3 my-1 border-t" />
    {apps.map(({ slug, name, shortName, icon }) => (
      <RailLink
        key={slug}
        href={`/${slug}`}
        label={shortName ?? name}
        icon={icon}
        pathname={pathname}
      />
    ))}
    <hr className="mx-3 mt-auto mb-1 border-t" />
    <RailLink
      href="/feedback"
      label="Feedback"
      icon={<MessageSquareTextIcon aria-hidden />}
      pathname={pathname}
    />
    <RailLink
      href="/settings"
      label="Settings"
      icon={<SettingsIcon aria-hidden />}
      pathname={pathname}
    />
  </nav>
)

const CurrentHubRail = ({ apps }: Pick<HubRailProps, 'apps'>) => (
  <HubRailBar apps={apps} pathname={usePathname()} />
)

/** The address is read inside Suspense, as the hub's other links do. */
export const HubRail = ({ apps }: Pick<HubRailProps, 'apps'>) => (
  <Suspense fallback={<HubRailBar apps={apps} pathname={null} />}>
    <CurrentHubRail apps={apps} />
  </Suspense>
)
