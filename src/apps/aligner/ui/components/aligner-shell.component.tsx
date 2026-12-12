'use client'

import { CameraIcon, ChartColumnIcon, SunIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo, useReducer, useSyncExternalStore, type ReactNode } from 'react'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { LoadingState } from '@/lib/ui/states'
import { createAlignerMocks } from '../aligner-mock.constants'
import { readNow } from '../hooks/use-aligner-now.hook'
import { alignerReducer, AlignerStoreContext } from '../hooks/use-aligner-store.hook'
import { AlignerSetupScreen } from '../screens/aligner-setup.screen'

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

const AlignerStore = ({ children }: { children: ReactNode }) => {
  const [data, dispatch] = useReducer(alignerReducer, readNow(), createAlignerMocks)
  const store = useMemo(() => ({ data, dispatch }), [data])
  return (
    <AlignerStoreContext.Provider value={store}>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {data.treatment ? children : <AlignerSetupScreen />}
        <AllAppsLink />
      </div>
      {data.treatment && <AlignerNav />}
    </AlignerStoreContext.Provider>
  )
}

/**
 * Holds the app's data for every screen, and shows first-time setup until a treatment exists.
 * Times depend on the phone's time zone, so nothing below renders on the server.
 */
export const AlignerShell = ({ children }: { children: ReactNode }) => {
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  return isInBrowser ? <AlignerStore>{children}</AlignerStore> : <LoadingState />
}
