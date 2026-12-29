'use client'

import { CameraIcon, ChartColumnIcon, SunIcon } from 'lucide-react'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AppPage } from '@/lib/ui/app-page'
import { AppTabBar } from '@/lib/ui/app-tab-bar'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
import type { AlignerStart } from '../../server/aligner.container'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerChooseScreen } from '../screens/aligner-choose.screen'
import { AlignerSetupScreen } from '../screens/aligner-setup.screen'
import { AlignerPersonSwitch } from './aligner-person-switch.component'
import { AlignerStore } from './aligner-store.component'
import { AlignerViewingBanner } from './aligner-viewing-banner.component'

const TABS = [
  { href: '/aligner', label: 'Today', Icon: SunIcon },
  { href: '/aligner/photos', label: 'Photos', Icon: CameraIcon },
  { href: '/aligner/progress', label: 'Progress', Icon: ChartColumnIcon },
] as const

/** Settings change a treatment, so they are only for your own. */
const ViewOnlySettings = () => (
  <section className="flex flex-col gap-2">
    <h1 className="type-title">Settings</h1>
    <p className="type-caption">Settings are for your own treatment, so they are hidden here.</p>
  </section>
)

/** With no treatment of your own: the choice, setup, or nothing more if nobody else has one. */
const NoTreatment = () => {
  const { shared, view } = useAlignerStore()
  return shared && view !== 'setup' ? <AlignerChooseScreen /> : <AlignerSetupScreen />
}

/** Someone else's treatment: marked view only, with Settings closed because they change it. */
const ViewOnly = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname()
  return (
    <>
      <AlignerViewingBanner />
      {pathname.startsWith('/aligner/settings') ? <ViewOnlySettings /> : children}
    </>
  )
}

const AlignerContent = ({ children }: { children: ReactNode }) => {
  const { data, isReadOnly } = useAlignerStore()
  if (!data.treatment) return <NoTreatment />
  return (
    <>
      <AlignerPersonSwitch />
      {isReadOnly ? <ViewOnly>{children}</ViewOnly> : children}
    </>
  )
}

const AlignerFrame = ({ children }: { children: ReactNode }) => {
  const { data } = useAlignerStore()
  return (
    <>
      <AppPage>
        <AlignerContent>{children}</AlignerContent>
      </AppPage>
      {data.treatment && <AppTabBar label="Aligner Tracker" tabs={TABS} />}
      <FeedbackScreenTracker appSlug="aligner" />
    </>
  )
}

/**
 * Holds the app's data for every screen. It opens on your own treatment, with a switch to the
 * other wearer's, view only. Without a treatment of your own it shows setup, or first the
 * choice between setup and viewing someone else's progress.
 * Times depend on the phone's time zone, so nothing below renders on the server; the data the
 * layout read there (`initial`) comes with the page, so the phone asks for nothing to open it.
 */
export const AlignerShell = ({
  initial,
  children,
}: {
  initial?: AlignerStart | null
  children: ReactNode
}) => {
  const isInBrowser = useIsInBrowser()
  if (!isInBrowser) return <LoadingState />
  return (
    <AlignerStore start="live" initial={initial}>
      <AlignerFrame>{children}</AlignerFrame>
    </AlignerStore>
  )
}
