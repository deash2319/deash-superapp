import '@/apps/themes.css'
import './hub-glass.css'
import type { ReactNode } from 'react'
import { sidebarApps } from '@/app/_ui/sidebar-apps'
import { SavedHubLook } from '@/lib/hub-prefs/saved-hub-look'
import { HubVisitMarker } from '@/lib/ui/all-apps-link'
import { AppSidebarFrame } from '@/lib/ui/app-sidebar'
import { HubNav } from './_ui/hub-nav.component'

/**
 * The hub, with the shared sidebar from 1024 px (ADR-0021) and its own bar on phones. `data-hub`
 * marks the hub's own screens, for the parts of Glass that only they have (`hub-glass.css`).
 */
const HubLayout = ({ children }: { children: ReactNode }) => (
  <div data-hub className="flex flex-1 flex-col">
    <AppSidebarFrame apps={sidebarApps()}>
      <HubNav />
      <main className="flex flex-1 flex-col pb-24 lg:pb-0">{children}</main>
      <HubVisitMarker />
    </AppSidebarFrame>
    <SavedHubLook />
  </div>
)

export default HubLayout
