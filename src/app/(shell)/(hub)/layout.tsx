import '@/apps/themes.css'
import type { ReactNode } from 'react'
import { HubVisitMarker } from '@/lib/ui/all-apps-link'
import { AppSidebarFrame } from '@/lib/ui/app-sidebar'
import { sidebarApps } from '@/app/_ui/sidebar-apps'
import { HubNav } from './_ui/hub-nav.component'

/** The hub, with the shared sidebar from 1024 px (ADR-0021) and its own bar on phones. */
const HubLayout = ({ children }: { children: ReactNode }) => (
  <AppSidebarFrame apps={sidebarApps()}>
    <HubNav />
    <main className="flex flex-1 flex-col pb-24 lg:pb-0">{children}</main>
    <HubVisitMarker />
  </AppSidebarFrame>
)

export default HubLayout
