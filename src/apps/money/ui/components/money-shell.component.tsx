'use client'

import { ReceiptIcon, SettingsIcon, UserIcon, UsersIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { LoadingState } from '@/lib/ui/states'
import { readReceiptAction } from '../../server/money.actions'
import { MoneyStore } from './money-store.component'

export const MONEY_TABS = [
  { href: '/money', label: 'Mine', Icon: UserIcon },
  { href: '/money/us', label: 'Us', Icon: UsersIcon },
  { href: '/money/split', label: 'Split', Icon: ReceiptIcon },
  { href: '/money/settings', label: 'Settings', Icon: SettingsIcon },
] as const

/** Which colours the screen takes: teal for Mine, plum for Us, blue for Split. */
export const moneyViewOf = (pathname: string) => {
  if (pathname.startsWith('/money/us')) return 'us'
  if (pathname.startsWith('/money/split')) return 'split'
  return 'mine'
}

const isCurrent = (pathname: string, href: string) =>
  href === '/money' ? pathname === href : pathname.startsWith(href)

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

export const MoneyNav = () => {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Money"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-lg border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      {MONEY_TABS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(pathname, href) ? 'page' : undefined}
          className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-primary"
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  )
}

/**
 * Holds Money's data for every screen and shows the tab bar. Receipts are read by Gemini on
 * the server, even while the rest runs on sample data. Dates depend on the phone's time
 * zone, so nothing below renders on the server.
 */
export const MoneyShell = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname()
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  if (!isInBrowser) return <LoadingState />
  return (
    <MoneyStore start="sample" reader={readReceiptAction}>
      <FeedbackScreenTracker appSlug="money" />
      <div
        data-money-view={moneyViewOf(pathname)}
        className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))]"
      >
        {children}
        <AllAppsLink />
      </div>
      <MoneyNav />
    </MoneyStore>
  )
}
