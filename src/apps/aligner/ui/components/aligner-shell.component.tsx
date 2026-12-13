'use client'

import { CameraIcon, ChartColumnIcon, SunIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { LoadingState } from '@/lib/ui/states'
import { useAlignerStore } from '../hooks/use-aligner-store.hook'
import { AlignerSetupScreen } from '../screens/aligner-setup.screen'
import { AlignerStore } from './aligner-store.component'

const TABS = [
  { href: '/aligner', label: 'Today', Icon: SunIcon },
  { href: '/aligner/photos', label: 'Photos', Icon: CameraIcon },
  { href: '/aligner/progress', label: 'Progress', Icon: ChartColumnIcon },
] as const

const isCurrent = (pathname: string, href: string) =>
  href === '/aligner' ? pathname === href : pathname.startsWith(href)

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

const AlignerNav = () => {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Aligner Tracker"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-lg border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(pathname, href) ? 'page' : undefined}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-(--aligner-link)"
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  )
}

const AlignerFrame = ({ children }: { children: ReactNode }) => {
  const { data } = useAlignerStore()
  return (
    <>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {data.treatment ? children : <AlignerSetupScreen />}
        <AllAppsLink />
      </div>
      {data.treatment && <AlignerNav />}
      <FeedbackScreenTracker appSlug="aligner" />
    </>
  )
}

/**
 * Holds the app's data for every screen, and shows first-time setup until a treatment exists.
 * Times depend on the phone's time zone, so nothing below renders on the server.
 */
export const AlignerShell = ({ children }: { children: ReactNode }) => {
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  if (!isInBrowser) return <LoadingState />
  return (
    <AlignerStore start="sample">
      <AlignerFrame>{children}</AlignerFrame>
    </AlignerStore>
  )
}
