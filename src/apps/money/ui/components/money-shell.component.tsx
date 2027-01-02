'use client'

import { CreditCardIcon, NotebookPenIcon, ScanLineIcon, SettingsIcon, UserIcon } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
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
  deleteFriendGroupAction,
  deletePotAction,
  deletePotContributionAction,
  deleteScanAction,
  deleteSharedExpenseAction,
  deleteSplitPresetAction,
  deleteTransactionAction,
  getMoneyOverviewAction,
  getScanAction,
  importStatementAction,
  readReceiptAction,
  recordFriendPaymentAction,
  saveCategoryAction,
  saveFriendAction,
  saveFriendBillAction,
  saveFriendGroupAction,
  savePotAction,
  saveScanAction,
  saveSharedExpenseAction,
  saveSplitPresetAction,
  saveTransactionAction,
  setFriendRemovedAction,
  settleUpAction,
  undoFriendPaymentAction,
  undoSettlementAction,
} from '../../server/money.actions'
import {
  addMccRulesAction,
  deleteCardAction,
  deleteMccRuleAction,
  getCardsAction,
  saveCardAction,
  saveMoneyAccentsAction,
  saveMoneyTimeZoneAction,
  tickCardCheckAction,
  untickCardCheckAction,
} from '../../server/money-cards.actions'
import type { MoneyCardsServerActions } from '../../server/money-cards.container'
import type { MoneyServerActions, MoneyStart } from '../../server/money.container'
import { withAccents, type AccentPart, type Accents } from '../../domain/money-accent.entity'
import type { SaveAccents } from '../hooks/use-money-colours.hook'
import { MONEY_PATHS } from '../money-paths.constants'
import { MoneyCardsStore } from './money-cards-store.component'
import { MoneyColours } from './money-colours.component'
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
  getScan: getScanAction,
  deleteScan: deleteScanAction,
  saveScan: saveScanAction,
  deleteSharedExpense: deleteSharedExpenseAction,
  settleUp: settleUpAction,
  savePot: savePotAction,
  addToPot: addToPotAction,
  undoSettlement: undoSettlementAction,
  deletePot: deletePotAction,
  deletePotContribution: deletePotContributionAction,
  saveFriendBill: saveFriendBillAction,
  recordFriendPayment: recordFriendPaymentAction,
  deleteFriendBill: deleteFriendBillAction,
  undoFriendPayment: undoFriendPaymentAction,
  saveFriend: saveFriendAction,
  setFriendRemoved: setFriendRemovedAction,
  saveFriendGroup: saveFriendGroupAction,
  deleteFriendGroup: deleteFriendGroupAction,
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
  { href: MONEY_PATHS.record, label: 'Record', Icon: NotebookPenIcon },
  { href: MONEY_PATHS.scan, label: 'Scan', Icon: ScanLineIcon },
  { href: '/money/cards', label: 'Cards', Icon: CreditCardIcon },
  { href: '/money/settings', label: 'Settings', Icon: SettingsIcon },
] as const

/** Which part of Money a page belongs to, and so which colours it takes. Settings goes with Mine. */
export const moneyPartOf = (pathname: string): AccentPart => {
  if (pathname.startsWith(MONEY_PATHS.record)) return 'record'
  if (pathname.startsWith(MONEY_PATHS.scan)) return 'scan'
  if (pathname.startsWith('/money/cards')) return 'cards'
  return 'mine'
}

/** On sample data the colours last as long as the page. */
const keepHere = (): SaveAccents => {
  let accents: Accents = {}
  return async (changes) => ({ ok: true, value: (accents = withAccents(accents, changes)) })
}

type MoneyShellProps = { children: ReactNode; initial?: MoneyStart | null }

const Money = ({ children, initial }: MoneyShellProps) => (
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
      <AppPage isPanel>{children}</AppPage>
      <AppTabBar label="Money" tabs={MONEY_TABS} />
    </MoneyCardsStore>
  </MoneyStore>
)

/**
 * Holds Money's data for every screen and shows the tab bar. With Supabase set up (the live
 * app), every change goes through a server action to the database; without it (a laptop with
 * no keys), Money runs on sample data in the browser. Receipts are read by Gemini on the server
 * either way. Dates depend on the phone's time zone, so nothing below renders on the server, but
 * the overview the layout read there (`initial`, ADR-0015) is shown at once, with no load.
 */
export const MoneyShell = ({ children, initial }: MoneyShellProps) => {
  const pathname = usePathname()
  const isInBrowser = useIsInBrowser()
  const [keepSample] = useState(keepHere)
  return (
    <MoneyColours
      part={moneyPartOf(pathname)}
      save={supabaseEnv() ? saveMoneyAccentsAction : keepSample}
    >
      {isInBrowser ? <Money initial={initial}>{children}</Money> : <LoadingState />}
    </MoneyColours>
  )
}
