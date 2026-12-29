import { appRegistry } from '@/apps/registry'
import type { SidebarApp } from '@/lib/ui/sidebar-links'

/**
 * Every app that isn't archived, for the desktop sidebar (ADR-0021). Each icon is drawn here,
 * because a server layout can hand the browser an element but not a component.
 */
export const sidebarApps = (): SidebarApp[] =>
  appRegistry
    .filter((app) => app.status !== 'archived')
    .map(({ slug, name, shortName, icon: Icon, tabs }) => ({
      slug,
      name,
      shortName,
      icon: <Icon aria-hidden />,
      tabs,
    }))
