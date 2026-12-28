'use client'

import { CreditCardIcon, ReceiptIcon, SettingsIcon, UserIcon, UsersIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore, type ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { supabaseEnv } from '@/lib/supabase/env'
import { LoadingState } from '@/lib/ui/states'
import {
  addStarterCategoriesAction,
  addToPotAction,
  categoriseTransactionAction,
  deleteCategoryAction,
  deleteFriendBillAction,
  deletePotAction,
  deletePotContributionAction,
  deleteSettlementAction,
  deleteSharedExpenseAction,
  deleteTransactionAction,
  getMoneyOverviewAction,
  importStatementAction,
  readReceiptAction,
  recordFriendPaymentAction,
  saveCategoryAction,
  saveFriendBillAction,
  savePotAction,
  saveReceiptSplitAction,
  saveSharedExpenseAction,
  saveTransactionAction,
  settleUpAction,
} from '../../server/money.actions'
import {
  addMccRulesAction,
  deleteCardAction,
  deleteMccRuleAction,
  getCardsAction,
  saveCardAction,
  saveMoneyTimeZoneAction,
  tickCardCheckAction,
  untickCardCheckAction,
} from '../../server/money-cards.actions'
import type { MoneyCardsServerActions } from '../../server/money-cards.container'
import type { MoneyServerActions, MoneyStart } from '../../server/money.container'
import { MoneyCardsStore } from './money-cards-store.component'
import { MoneyStore } from './money-store.component'

/** Each use case as a server action: the browser asks, the server reads and writes Supabase. */
export const MONEY_SERVER_ACTIONS: MoneyServerActions = {
  addStarterCategories: addStarterCategoriesAction,
  getOverview: getMoneyOverviewAction,
  saveTransaction: saveTransactionAction,
  categoriseTransaction: categoriseTransactionAction,
  deleteTransaction: deleteTransactionAction,
  importStatement: importStatementAction,
  saveCategory: saveCategoryAction,
  deleteCategory: deleteCategoryAction,
  saveSharedExpense: saveSharedExpenseAction,
  saveReceiptSplit: saveReceiptSplitAction,
  deleteSharedExpense: deleteSharedExpenseAction,
  settleUp: settleUpAction,
  savePot: savePotAction,
  addToPot: addToPotAction,
  deleteSettlement: deleteSettlementAction,
  deletePot: deletePotAction,
  deletePotContribution: deletePotContributionAction,
  saveFriendBill: saveFriendBillAction,
  recordFriendPayment: recordFriendPaymentAction,
  deleteFriendBill: deleteFriendBillAction,
}

/** The Cards tab's use cases as server actions. */
export const MONEY_CARDS_SERVER_ACTIONS: MoneyCardsServerActions = {
  getCards: getCardsAction,
  saveCard: saveCardAction,
  deleteCard: deleteCardAction,
  addMccRules: addMccRulesAction,
  deleteMccRule: deleteMccRuleAction,
  tickCardCheck: tickCardCheckAction,
  untickCardCheck: untickCardCheckAction,
}

export const MONEY_TABS = [
  { href: '/money', label: 'Mine', Icon: UserIcon },
  { href: '/money/us', label: 'Us', Icon: UsersIcon },
  { href: '/money/split', label: 'Split', Icon: ReceiptIcon },
  { href: '/money/cards', label: 'Cards', Icon: CreditCardIcon },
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
      className="fixed right-0 left-(--sidebar-room,0px) bottom-0 z-10 mx-auto flex max-w-lg border-t bg-background pb-[env(safe-area-inset-bottom)]"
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
 * Holds Money's data for every screen and shows the tab bar. With Supabase set up (the live
 * app), every change goes through a server action to the database; without it (a laptop with
 * no keys), Money runs on sample data in the browser. Receipts are read by Gemini on the server
 * either way. Dates depend on the phone's time zone, so nothing below renders on the server, but
 * the overview the layout read there (`initial`, ADR-0015) is shown at once, with no load.
 */
export const MoneyShell = ({
  children,
  initial,
}: {
  children: ReactNode
  initial?: MoneyStart | null
}) => {
  const pathname = usePathname()
  const isInBrowser = useSyncExternalStore(subscribe, inBrowser, onServer)
  if (!isInBrowser) return <LoadingState />
  return (
    <MoneyStore
      start="sample"
      reader={readReceiptAction}
      actions={supabaseEnv() ? MONEY_SERVER_ACTIONS : undefined}
      initial={initial}
    >
      <MoneyCardsStore
        actions={supabaseEnv() ? MONEY_CARDS_SERVER_ACTIONS : undefined}
        saveTimeZone={supabaseEnv() ? saveMoneyTimeZoneAction : undefined}
      >
        <FeedbackScreenTracker appSlug="money" />
        <div
          data-money-view={moneyViewOf(pathname)}
          className="mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pt-[calc(1.5rem+env(safe-area-inset-top)+var(--theme-pill-room,0px))] pb-[calc(6rem+env(safe-area-inset-bottom))]"
        >
          {children}
          <AllAppsLink />
        </div>
        <MoneyNav />
      </MoneyCardsStore>
    </MoneyStore>
  )
}
