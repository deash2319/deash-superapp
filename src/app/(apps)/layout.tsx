import { Albert_Sans, DM_Sans, Fraunces } from 'next/font/google'
import type { ReactNode } from 'react'
import { sidebarApps } from '@/app/_ui/sidebar-apps'
import { SavedHubLook } from '@/lib/hub-prefs/saved-hub-look'
import { AppSidebarFrame } from '@/lib/ui/app-sidebar'

// The sidebar keeps the hub's type in every app, so these load here as they do for the hub.
const dmSans = DM_Sans({ variable: '--font-dm-sans', subsets: ['latin'] })
const fraunces = Fraunces({ variable: '--font-fraunces', subsets: ['latin'] })
// The slim rail's font, in Glass. Not preloaded, so nobody on Classic downloads it.
const albertSans = Albert_Sans({
  variable: '--font-albert-sans',
  subsets: ['latin'],
  preload: false,
})

/**
 * Every mini-app, with the shared sidebar beside it from 1024 px (ADR-0021). Phones see only the
 * app. The guest page lives in (public), so guests never see the sidebar, nor Glass (ADR-0026).
 */
const AppsLayout = ({ children }: { children: ReactNode }) => (
  <div
    className={`${dmSans.variable} ${fraunces.variable} ${albertSans.variable} flex flex-1 flex-col`}
  >
    <AppSidebarFrame apps={sidebarApps()}>{children}</AppSidebarFrame>
    <SavedHubLook />
  </div>
)

export default AppsLayout
