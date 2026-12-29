'use client'

import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'
import type { AppTab } from '@/lib/app-manifest'
import { cn } from '@/lib/utils'
import { BottomBar } from './bottom-bar'
import { isCurrentTab } from './sidebar-links'

/** One of an app's main screens, with the icon its bottom bar shows. */
export type AppIconTab = AppTab & { Icon: LucideIcon }

type TabLinksProps = { tabs: readonly AppIconTab[]; pathname: string | null }

/** Above this many tabs the words need smaller type to fit a phone. */
const ROOMY_TABS = 5

/**
 * The links of a bottom bar: an icon over a word each, the open one in the app's `--app-link`.
 * The first tab is the app's home, so it is marked only on its exact address.
 */
const TabLinks = ({ tabs, pathname }: TabLinksProps) =>
  tabs.map(({ href, label, Icon }, index) => (
    <Link
      key={href}
      href={href}
      aria-current={isCurrentTab(pathname, tabs, index) ? 'page' : undefined}
      className={cn(
        'flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-(--app-link,var(--primary))',
        tabs.length > ROOMY_TABS && 'text-[11px]',
      )}
    >
      <Icon aria-hidden className="size-5" />
      {label}
    </Link>
  ))

const CurrentTabLinks = ({ tabs }: Pick<TabLinksProps, 'tabs'>) => (
  <TabLinks tabs={tabs} pathname={usePathname()} />
)

/** The address is read inside Suspense: a page with an id in it only knows it once opened. */
export const AppTabLinks = ({ tabs }: Pick<TabLinksProps, 'tabs'>) => (
  <Suspense fallback={<TabLinks tabs={tabs} pathname={null} />}>
    <CurrentTabLinks tabs={tabs} />
  </Suspense>
)

type AppTabBarProps = Pick<TabLinksProps, 'tabs'> & {
  /** The app's name, for screen readers. */
  label: string
  className?: string
}

/** The bottom tab bar of an app's main screens (standards §9). */
export const AppTabBar = ({ label, tabs, className }: AppTabBarProps) => (
  <BottomBar as="nav" aria-label={label} className={cn('flex', className)}>
    <AppTabLinks tabs={tabs} />
  </BottomBar>
)
