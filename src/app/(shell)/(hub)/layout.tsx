import '@/apps/themes.css'
import type { ReactNode } from 'react'
import { appRegistry } from '@/apps/registry'
import { HubVisitMarker } from '@/lib/ui/all-apps-link'
import { HubNav } from './_ui/hub-nav.component'

const HubLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-1 flex-col lg:flex-row">
    <HubNav
      apps={appRegistry
        .filter((app) => app.status !== 'archived')
        .map(({ slug, name }) => ({ slug, name }))}
    />
    <main className="flex flex-1 flex-col pb-24 lg:pb-0">{children}</main>
    <HubVisitMarker />
  </div>
)

export default HubLayout
