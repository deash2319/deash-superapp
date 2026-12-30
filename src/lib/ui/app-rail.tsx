'use client'

import { HouseIcon, MessageCircleIcon, MessageSquareTextIcon, SettingsIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Fragment, Suspense, type ReactNode } from 'react'
import { isCurrentHref, isCurrentTab, type SidebarApp } from './sidebar-links'

type RailLinkProps = {
  href: string
  label: string
  icon: ReactNode
  /** `page` for the screen being shown, `true` for the app that holds it. */
  current?: 'page' | 'true'
}

const RailLink = ({ href, label, icon, current }: RailLinkProps) => (
  <Link
    href={href}
    aria-current={current}
    className="flex min-h-13 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl text-[13px] text-(--hub-muted) outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring aria-[current]:bg-secondary aria-[current]:font-semibold aria-[current]:text-(--hub-ink) [&_svg]:size-5.5"
  >
    {icon}
    {label}
  </Link>
)

type AppRailProps = { apps: readonly SidebarApp[]; pathname: string | null }

/**
 * The open app's pages, under its icon (Deon, 30 Dec). Always shown: they are few and short, and
 * the rail keeps its width, so the page beside it loses no room.
 */
const RailPages = ({ app, pathname }: { app: SidebarApp; pathname: string | null }) => {
  const tabs = app.tabs ?? []
  return (
    <nav
      aria-label={`${app.name} pages`}
      className="mb-1 flex shrink-0 flex-col gap-0.5 rounded-2xl bg-secondary/60 p-1"
    >
      {tabs.map((tab, index) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={isCurrentTab(pathname, tabs, index) ? 'page' : undefined}
          className="flex min-h-9 items-center justify-center rounded-xl px-1 text-center text-[13px] leading-tight text-(--hub-muted) outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring aria-[current=page]:bg-(--hub-ink) aria-[current=page]:font-semibold aria-[current=page]:text-popover"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

/**
 * The slim glass sidebar: the same links as the other one (ADR-0021), an icon over a short name,
 * with the open app's pages under it. `glass.css` shows it in Glass from 1024 px, in the other's
 * place (ADR-0026).
 */
export const AppRailBar = ({ apps, pathname }: AppRailProps) => {
  const hub = (href: string) => (isCurrentHref(pathname, href) ? 'page' : undefined)
  return (
    <nav aria-label="Slim sidebar" className="app-rail">
      <RailLink href="/" label="Home" icon={<HouseIcon aria-hidden />} current={hub('/')} />
      <RailLink
        href="/ask"
        label="Ask"
        icon={<MessageCircleIcon aria-hidden />}
        current={hub('/ask')}
      />
      <hr className="mx-3 my-1 border-t" />
      {apps.map((app) => {
        const href = `/${app.slug}`
        const isOpen = isCurrentHref(pathname, href)
        const hasPages = (app.tabs?.length ?? 0) > 0
        return (
          <Fragment key={app.slug}>
            <RailLink
              href={href}
              label={app.shortName ?? app.name}
              icon={app.icon}
              // With pages, the page is the screen and the app only holds it.
              current={isOpen ? (hasPages ? 'true' : 'page') : undefined}
            />
            {isOpen && hasPages && <RailPages app={app} pathname={pathname} />}
          </Fragment>
        )
      })}
      <hr className="mx-3 mt-auto mb-1 border-t" />
      <RailLink
        href="/feedback"
        label="Feedback"
        icon={<MessageSquareTextIcon aria-hidden />}
        current={hub('/feedback')}
      />
      <RailLink
        href="/settings"
        label="Settings"
        icon={<SettingsIcon aria-hidden />}
        current={hub('/settings')}
      />
    </nav>
  )
}

const CurrentAppRail = ({ apps }: Pick<AppRailProps, 'apps'>) => (
  <AppRailBar apps={apps} pathname={usePathname()} />
)

/** The address is read inside Suspense, as the hub's other links do. */
export const AppRail = ({ apps }: Pick<AppRailProps, 'apps'>) => (
  <Suspense fallback={<AppRailBar apps={apps} pathname={null} />}>
    <CurrentAppRail apps={apps} />
  </Suspense>
)
