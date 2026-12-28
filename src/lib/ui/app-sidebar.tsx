'use client'

import {
  HouseIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PanelLeftIcon,
  SettingsIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, type ReactNode } from 'react'
import type { AppTab } from '@/lib/app-manifest'
import { cn } from '@/lib/utils'
import { useAppSidebarFold, type AppSidebarFold } from './use-app-sidebar-fold.hook'

/**
 * An app as the sidebar lists it. The icon comes already drawn (`<Icon aria-hidden />`), because
 * a server layout cannot hand a component to the browser, only an element.
 */
export type SidebarApp = {
  slug: string
  name: string
  /** For the hub's slim rail, where a long name does not fit. */
  shortName?: string
  icon: ReactNode
  tabs?: readonly AppTab[]
}

/** Whether a link is the screen being shown; /ask also covers a saved chat and Past chats. */
export const isCurrentHref = (pathname: string | null, href: string) =>
  pathname !== null && (pathname === href || (href !== '/' && pathname.startsWith(`${href}/`)))

/** An app's first tab is its home, so it is marked only on its exact address. */
export const isCurrentTab = (pathname: string | null, tabs: readonly AppTab[], index: number) => {
  const href = tabs[index]?.href
  if (href === undefined) return false
  return index === 0 ? pathname === href : isCurrentHref(pathname, href)
}

const HUB_TOP = [
  { href: '/', label: 'Home', icon: <HouseIcon aria-hidden /> },
  { href: '/ask', label: 'Ask', icon: <MessageCircleIcon aria-hidden /> },
]
const HUB_FOOT = [
  { href: '/feedback', label: 'Feedback', icon: <MessageSquareTextIcon aria-hidden /> },
  { href: '/settings', label: 'Settings', icon: <SettingsIcon aria-hidden /> },
]

type AppSidebarProps = {
  apps: readonly SidebarApp[]
  pathname: string | null
  fold: AppSidebarFold
  onToggle: () => void
}

type SideLinkProps = {
  href: string
  label: string
  icon: ReactNode
  isOpen: boolean
  current?: 'page' | 'true'
}

// Folded, only the icon shows; the name stays for screen readers, so every link keeps it.
const SideLink = ({ href, label, icon, isOpen, current }: SideLinkProps) => (
  <Link
    href={href}
    aria-current={current}
    title={isOpen ? undefined : label}
    className={cn(
      'flex h-10.5 shrink-0 items-center gap-3 rounded-xl px-3 text-[15px] font-medium outline-none focus-visible:ring-3 focus-visible:ring-(--hub-sidebar-foreground)/60 aria-[current]:bg-(--hub-sidebar-active) aria-[current]:font-bold [&_svg]:size-4.5 [&_svg]:shrink-0',
      !isOpen && 'justify-center',
    )}
  >
    {icon}
    <span className={cn('truncate', !isOpen && 'sr-only')}>{label}</span>
  </Link>
)

/**
 * The desktop sidebar (ADR-0021): Home, Ask, the apps, then Feedback and Settings at the bottom.
 * The open app's tabs sit under it, indented, from the same list as its bottom bar. A button folds
 * it to a strip of icons. Shown from 1024 px; phones keep their bottom bars.
 */
export const AppSidebar = ({ apps, pathname, fold, onToggle }: AppSidebarProps) => {
  const isOpen = fold === 'open'
  const hubCurrent = (href: string) => (isCurrentHref(pathname, href) ? 'page' : undefined)

  return (
    <nav
      aria-label="Sidebar"
      data-sidebar-nav
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col gap-0.5 overflow-y-auto bg-(--hub-sidebar) py-6 font-(family-name:--font-dm-sans) text-(--hub-sidebar-foreground) lg:flex',
        isOpen ? 'w-65 px-3.5' : 'w-18 px-3',
      )}
    >
      <div
        className={cn(
          'mb-3.5 flex min-h-10 items-center',
          isOpen ? 'justify-between pr-1 pl-3' : 'justify-center',
        )}
      >
        {isOpen && (
          <p className="font-(family-name:--font-fraunces) text-2xl font-semibold">Our Hub</p>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={isOpen ? 'Collapse the sidebar' : 'Expand the sidebar'}
          aria-expanded={isOpen}
          className="grid size-9 place-items-center rounded-[10px] outline-none hover:bg-(--hub-sidebar-active) focus-visible:ring-3 focus-visible:ring-(--hub-sidebar-foreground)/60"
        >
          <PanelLeftIcon aria-hidden className="size-4.5" />
        </button>
      </div>

      {HUB_TOP.map((item) => (
        <SideLink key={item.href} {...item} isOpen={isOpen} current={hubCurrent(item.href)} />
      ))}

      {apps.map((app) => {
        const href = `/${app.slug}`
        const isCurrentApp = isCurrentHref(pathname, href)
        const tabs = app.tabs ?? []
        // With tabs, the tab is the page and the app only holds it.
        const current = isCurrentApp ? (tabs.length > 0 ? 'true' : 'page') : undefined
        return (
          <div key={app.slug} className="flex flex-col">
            <SideLink
              href={href}
              label={app.name}
              icon={app.icon}
              isOpen={isOpen}
              current={current}
            />
            {isOpen && isCurrentApp && tabs.length > 0 && (
              <nav
                aria-label={app.name}
                className="mt-1 mb-2.5 ml-5 flex flex-col gap-0.5 border-l border-(--hub-sidebar-active) pl-3"
              >
                {tabs.map((tab, index) => (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={isCurrentTab(pathname, tabs, index) ? 'page' : undefined}
                    className="flex h-9 items-center rounded-[10px] px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-(--hub-sidebar-foreground)/60 aria-[current=page]:bg-(--hub-sidebar-foreground) aria-[current=page]:font-bold aria-[current=page]:text-(--hub-sidebar)"
                  >
                    {tab.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>
        )
      })}

      <div className="mt-auto flex flex-col gap-0.5 pt-6">
        {HUB_FOOT.map((item) => (
          <SideLink key={item.href} {...item} isOpen={isOpen} current={hubCurrent(item.href)} />
        ))}
      </div>
    </nav>
  )
}

type FrameProps = {
  apps: readonly SidebarApp[]
  /** The hub's slim glass sidebar, shown in this one's place when Glass is on (ADR-0025). */
  rail?: ReactNode
  children: ReactNode
}

/** Reads the address, which a screen with an id in it only knows when it is opened. */
const CurrentAppSidebar = (props: Omit<AppSidebarProps, 'pathname'>) => (
  <AppSidebar {...props} pathname={usePathname()} />
)

/**
 * A page with the sidebar beside it from 1024 px. `data-sidebar` tells the page how much room the
 * sidebar takes (`--sidebar-room` in globals.css), so bars fixed to the window can sit beside it.
 * The address is read inside Suspense, as the hub's own links do.
 */
export const AppSidebarFrame = ({ apps, rail, children }: FrameProps) => {
  const { fold, toggle } = useAppSidebarFold()
  return (
    <div data-sidebar={fold} className="flex flex-1 flex-col lg:flex-row">
      {rail}
      <Suspense fallback={<AppSidebar apps={apps} pathname={null} fold={fold} onToggle={toggle} />}>
        <CurrentAppSidebar apps={apps} fold={fold} onToggle={toggle} />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  )
}
