'use client'

import {
  HouseIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  SettingsIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import { isCurrentHref, isCurrentTab, type SidebarApp } from './sidebar-links'
import { APP_RAIL_TABS_KEY, useAppSidebarFold } from './use-app-sidebar-fold.hook'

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

type AppRailProps = { apps: readonly SidebarApp[]; pathname: string | null }

/**
 * The slim glass sidebar: the same links as the other one (ADR-0021), an icon over a short name.
 * `glass.css` shows it in Glass from 1024 px, in the other's place (ADR-0026).
 */
export const AppRailBar = ({ apps, pathname }: AppRailProps) => (
  <nav aria-label="Slim sidebar" className="app-rail">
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

type AppRailTabsProps = {
  app: SidebarApp
  pathname: string | null
  isOpen: boolean
  onToggle: () => void
}

/**
 * The open app's pages, in a panel beside the slim rail. Folded, only the button to open it stays,
 * so a wide table gets the room. `data-rail-tabs` tells the page how much room it takes.
 */
export const AppRailTabs = ({ app, pathname, isOpen, onToggle }: AppRailTabsProps) => {
  const tabs = app.tabs ?? []
  const Icon = isOpen ? PanelLeftCloseIcon : PanelLeftOpenIcon
  return (
    <div data-rail-tabs={isOpen ? 'open' : 'folded'} className="app-rail-tabs">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-label={isOpen ? `Hide ${app.name} pages` : `Show ${app.name} pages`}
        className="grid size-11 shrink-0 place-items-center self-end rounded-2xl outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring"
      >
        <Icon aria-hidden className="size-5" />
      </button>
      {isOpen && (
        <nav aria-label={`${app.name} pages`} className="flex flex-col gap-0.5">
          {tabs.map((tab, index) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={isCurrentTab(pathname, tabs, index) ? 'page' : undefined}
              className="flex min-h-11 items-center rounded-2xl px-3.5 text-sm text-(--hub-muted) outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring aria-[current=page]:bg-secondary aria-[current=page]:font-semibold aria-[current=page]:text-(--hub-ink)"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}

const CurrentAppRail = ({ apps }: Pick<AppRailProps, 'apps'>) => {
  const pathname = usePathname()
  const { fold, toggle } = useAppSidebarFold(APP_RAIL_TABS_KEY)
  const open = apps.find(({ slug, tabs }) => tabs?.length && isCurrentHref(pathname, `/${slug}`))
  return (
    <>
      <AppRailBar apps={apps} pathname={pathname} />
      {open && (
        <AppRailTabs app={open} pathname={pathname} isOpen={fold === 'open'} onToggle={toggle} />
      )}
    </>
  )
}

/** The address is read inside Suspense, as the hub's other links do. */
export const AppRail = ({ apps }: Pick<AppRailProps, 'apps'>) => (
  <Suspense fallback={<AppRailBar apps={apps} pathname={null} />}>
    <CurrentAppRail apps={apps} />
  </Suspense>
)
