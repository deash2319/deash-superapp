import type { ReactNode } from 'react'
import type { AppTab } from '@/lib/app-manifest'

/**
 * An app as the sidebars list it. The icon comes already drawn (`<Icon aria-hidden />`), because
 * a server layout cannot hand a component to the browser, only an element.
 */
export type SidebarApp = {
  slug: string
  name: string
  /** For the slim rail, where a long name does not fit. */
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
