import '@/apps/themes.css'
import './hub-glass.css'
import { Suspense, type ReactNode } from 'react'
import { sidebarApps } from '@/app/_ui/sidebar-apps'
import { getHubPrefs } from '@/lib/hub-prefs/hub-prefs.queries'
import { HubVisitMarker } from '@/lib/ui/all-apps-link'
import { AppSidebarFrame } from '@/lib/ui/app-sidebar'
import { HubBackdrop } from './_ui/hub-backdrop.component'
import { HubLookKeeper } from './_ui/hub-look-keeper.component'
import { HubNav } from './_ui/hub-nav.component'
import { HubRail } from './_ui/hub-rail.component'

const SavedLook = async () => <HubLookKeeper saved={(await getHubPrefs())?.look ?? null} />

/**
 * The hub, with the shared sidebar from 1024 px (ADR-0021) and its own bar on phones. In Glass
 * (ADR-0025) the slim rail takes the sidebar's place and a landscape goes behind everything.
 * `data-hub` marks the hub's own screens, so sign-in and the mini-apps keep their look.
 */
const HubLayout = ({ children }: { children: ReactNode }) => (
  <div data-hub className="flex flex-1 flex-col">
    <HubBackdrop />
    <AppSidebarFrame apps={sidebarApps()} rail={<HubRail apps={sidebarApps()} />}>
      <HubNav />
      <main className="flex flex-1 flex-col pb-24 lg:pb-0">{children}</main>
      <HubVisitMarker />
    </AppSidebarFrame>
    <Suspense fallback={null}>
      <SavedLook />
    </Suspense>
  </div>
)

export default HubLayout
