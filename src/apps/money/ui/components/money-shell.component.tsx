'use client'

import { CreditCardIcon, ReceiptIcon, SettingsIcon, UserIcon, UsersIcon } from 'lucide-react'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { FeedbackScreenTracker } from '@/lib/feedback/feedback-screen-tracker'
import { AppPage } from '@/lib/ui/app-page'
import { AppTabBar } from '@/lib/ui/app-tab-bar'
import { supabaseEnv } from '@/lib/supabase/env'
import { LoadingState } from '@/lib/ui/states'
import { useIsInBrowser } from '@/lib/ui/use-is-in-browser.hook'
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
  deleteSplitPresetAction,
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
  saveSplitPresetAction,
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
  saveSplitPreset: saveSplitPresetAction,
  deleteSplitPreset: deleteSplitPresetAction,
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
  const isInBrowser = useIsInBrowser()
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
        <AppPage isPanel data-money-view={moneyViewOf(pathname)}>
          {children}
        </AppPage>
        <AppTabBar label="Money" tabs={MONEY_TABS} />
      </MoneyCardsStore>
    </MoneyStore>
  )
}
