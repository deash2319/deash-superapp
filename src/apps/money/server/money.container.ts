import { addStarterCategories } from '../application/money-add-starter-categories.use-case'
import { addToPot } from '../application/money-add-to-pot.use-case'
import { categoriseTransaction } from '../application/money-categorise-transaction.use-case'
import { createMemoryCategoryRepository } from '../application/money-category.memory-repository'
import type { CategoryRepository } from '../application/money-category.repository'
import { deleteCategory } from '../application/money-delete-category.use-case'
import { deleteFriendBill } from '../application/money-delete-friend-bill.use-case'
import { deleteFriendGroup } from '../application/money-delete-friend-group.use-case'
import { deletePotContribution } from '../application/money-delete-pot-contribution.use-case'
import { deletePot } from '../application/money-delete-pot.use-case'
import { deleteScan } from '../application/money-delete-scan.use-case'
import { deleteSharedExpense } from '../application/money-delete-shared-expense.use-case'
import { deleteSplitPreset } from '../application/money-delete-split-preset.use-case'
import { deleteTransaction } from '../application/money-delete-transaction.use-case'
import { createMemoryFriendRepositories } from '../application/money-friend.memory-repository'
import type { FriendBillRepository, FriendRepository } from '../application/money-friend.repository'
import { getScan } from '../application/money-get-scan.use-case'
import { getOverview, type MoneyOverview } from '../application/money-get-overview.use-case'
import { importStatement } from '../application/money-import-statement.use-case'
import { createMemoryMerchantRuleRepository } from '../application/money-merchant-rule.memory-repository'
import type { MerchantRuleRepository } from '../application/money-merchant-rule.repository'
import { createMemoryPotRepository } from '../application/money-pot.memory-repository'
import type { PotRepository } from '../application/money-pot.repository'
import { readReceipt } from '../application/money-read-receipt.use-case'
import { recordFriendPayment } from '../application/money-record-friend-payment.use-case'
import { saveCategory } from '../application/money-save-category.use-case'
import { saveFriendBill } from '../application/money-save-friend-bill.use-case'
import { saveFriend } from '../application/money-save-friend.use-case'
import { saveFriendGroup } from '../application/money-save-friend-group.use-case'
import { savePot } from '../application/money-save-pot.use-case'
import { saveScan } from '../application/money-save-scan.use-case'
import { saveSharedExpense } from '../application/money-save-shared-expense.use-case'
import { saveSplitPreset } from '../application/money-save-split-preset.use-case'
import { saveTransaction } from '../application/money-save-transaction.use-case'
import { createMemoryScanRepository } from '../application/money-scan.memory-repository'
import type { ScanRepository } from '../application/money-scan.repository'
import { createMemorySettlementRepository } from '../application/money-settlement.memory-repository'
import type { SettlementRepository } from '../application/money-settlement.repository'
import { setFriendRemoved } from '../application/money-set-friend-removed.use-case'
import { settleUp } from '../application/money-settle-up.use-case'
import { createMemorySharedExpenseRepository } from '../application/money-shared-expense.memory-repository'
import type { SharedExpenseRepository } from '../application/money-shared-expense.repository'
import { createMemorySplitPresetRepository } from '../application/money-split-preset.memory-repository'
import type { SplitPresetRepository } from '../application/money-split-preset.repository'
import { createMemoryTransactionRepository } from '../application/money-transaction.memory-repository'
import type { TransactionRepository } from '../application/money-transaction.repository'
import { undoFriendPayment } from '../application/money-undo-friend-payment.use-case'
import { undoSettlement } from '../application/money-undo-settlement.use-case'
import { createMemorySharedRuleRepository } from '../application/money-shared-rule.memory-repository'
import type { SharedRuleRepository } from '../application/money-shared-rule.repository'
import type { Clock, MoneyPeople, NewId, ReceiptReader } from '../application/money.ports'
import { toLocalDateTime } from '../domain/money-month.entity'
import { createSupabaseCategoryRepository } from '../infrastructure/money-category.supabase-repository'
import { createSupabaseFriendBillRepository } from '../infrastructure/money-friend-bill.supabase-repository'
import { createSupabaseFriendRepository } from '../infrastructure/money-friend.supabase-repository'
import { createSupabaseMerchantRuleRepository } from '../infrastructure/money-merchant-rule.supabase-repository'
import { createSupabasePotRepository } from '../infrastructure/money-pot.supabase-repository'
import type { MoneyDb } from '../infrastructure/money-rows.supabase-repository'
import { createSupabaseScanRepository } from '../infrastructure/money-scan.supabase-repository'
import { createSupabaseSettlementRepository } from '../infrastructure/money-settlement.supabase-repository'
import { createSupabaseSharedExpenseRepository } from '../infrastructure/money-shared-expense.supabase-repository'
import { createSupabaseSharedRuleRepository } from '../infrastructure/money-shared-rule.supabase-repository'
import { createSupabaseSplitPresetRepository } from '../infrastructure/money-split-preset.supabase-repository'
import { createSupabaseTransactionRepository } from '../infrastructure/money-transaction.supabase-repository'
import {
  createEmptyMoneySeed,
  createMoneyMocks,
  mockReceiptReader,
  type MoneySeed,
} from '../infrastructure/money.mocks'

export type { CategoryDraft } from '../application/money-save-category.use-case'
export type { FriendBillDraft } from '../application/money-save-friend-bill.use-case'
export type { FriendDraft } from '../application/money-save-friend.use-case'
export type { FriendGroupDraft } from '../application/money-save-friend-group.use-case'
export type { MoneyOverview } from '../application/money-get-overview.use-case'
export type { PotDraft } from '../application/money-save-pot.use-case'
export type { ScanDraft } from '../application/money-save-scan.use-case'
export type { ScanBills } from '../application/money-scan.repository'
export type { SharedExpenseDraft } from '../domain/money-shared-expense-draft.entity'
export type { SplitPresetDraft } from '../application/money-save-split-preset.use-case'
export type { TransactionDraft } from '../application/money-save-transaction.use-case'
export type {
  ReceiptDraft,
  ReceiptPhoto,
  ReceiptReader,
  ReceiptReadError,
} from '../application/money.ports'

/** The sample data, for the screens' tests: ui/ reads infrastructure/ only through here. */
export { createMoneyMocks, MOCK_RECEIPT } from '../infrastructure/money.mocks'

export type MoneyRepositories = {
  categories: CategoryRepository
  transactions: TransactionRepository
  rules: MerchantRuleRepository
  expenses: SharedExpenseRepository
  sharedRules: SharedRuleRepository
  settlements: SettlementRepository
  pots: PotRepository
  friends: FriendRepository
  friendBills: FriendBillRepository
  scans: ScanRepository
  presets: SplitPresetRepository
}

type MoneyContainerOptions = {
  people: MoneyPeople
  newId?: NewId
  now?: Clock
  /** Reads receipt photos; null until the AI helper is set up, and Scan receipt says so. */
  reader?: ReceiptReader | null
}

/** Composition root: gives every use case the repositories it runs on. */
export const createMoneyContainer = (
  repositories: MoneyRepositories,
  {
    people,
    newId = () => crypto.randomUUID(),
    now = () => new Date(),
    reader = null,
  }: MoneyContainerOptions,
) => {
  const {
    categories,
    transactions,
    rules,
    expenses,
    sharedRules,
    settlements,
    pots,
    friends,
    friendBills,
    scans,
    presets,
  } = repositories
  return {
    addStarterCategories: addStarterCategories({ people, categories, presets, newId }),
    getOverview: getOverview({ people, ...repositories }),
    saveTransaction: saveTransaction({ people, transactions, categories, rules, newId, now }),
    categoriseTransaction: categoriseTransaction({
      people,
      transactions,
      categories,
      rules,
      newId,
    }),
    deleteTransaction: deleteTransaction({ transactions }),
    importStatement: importStatement({ people, transactions, rules, newId, now }),
    saveCategory: saveCategory({ people, categories, newId }),
    deleteCategory: deleteCategory({ categories, expenses, sharedRules }),
    saveSharedExpense: saveSharedExpense({ people, expenses, categories, sharedRules, now }),
    deleteSharedExpense: deleteSharedExpense({ expenses, scans }),
    settleUp: settleUp({ people, settlements, now }),
    undoSettlement: undoSettlement({ settlements }),
    getScan: getScan({ scans }),
    deleteScan: deleteScan({ scans }),
    saveScan: saveScan({ people, friends, friendBills, expenses, scans, newId, now }),
    savePot: savePot({ pots, newId, now }),
    deletePot: deletePot({ pots }),
    addToPot: addToPot({ people, pots, newId, now }),
    deletePotContribution: deletePotContribution({ pots }),
    saveFriend: saveFriend({ friends, now }),
    setFriendRemoved: setFriendRemoved({ friends }),
    saveFriendGroup: saveFriendGroup({ friends, now }),
    deleteFriendGroup: deleteFriendGroup({ friends }),
    saveFriendBill: saveFriendBill({ people, friends, friendBills, newId, now }),
    deleteFriendBill: deleteFriendBill({ friendBills, scans }),
    recordFriendPayment: recordFriendPayment({ people, friends, now }),
    undoFriendPayment: undoFriendPayment({ friends }),
    saveSplitPreset: saveSplitPreset({ people, presets, newId }),
    deleteSplitPreset: deleteSplitPreset({ people, presets }),
    readReceipt: readReceipt({ reader }),
  }
}

export type MoneyContainer = ReturnType<typeof createMoneyContainer>

/** What the mock phase starts from: the sample month, or nothing spent yet. */
export type MoneyMockStart = 'sample' | 'empty'

const fromSeed = (seed: MoneySeed, reader: ReceiptReader) => {
  const viewer = seed.people.me.id
  const expenses = createMemorySharedExpenseRepository(seed.expenses)
  const friends = createMemoryFriendRepositories(seed.friends)
  return createMoneyContainer(
    {
      categories: createMemoryCategoryRepository(viewer, seed.categories),
      transactions: createMemoryTransactionRepository(viewer, seed.transactions),
      rules: createMemoryMerchantRuleRepository(viewer, seed.rules),
      expenses,
      sharedRules: createMemorySharedRuleRepository(),
      settlements: createMemorySettlementRepository(seed.settlements, expenses),
      pots: createMemoryPotRepository({ pots: seed.pots, contributions: seed.contributions }),
      ...friends,
      scans: createMemoryScanRepository([], { expenses, friendBills: friends.friendBills }),
      presets: createMemorySplitPresetRepository(seed.splitPresets),
    },
    { people: seed.people, reader },
  )
}

/**
 * The same use cases on memory repositories, built in the browser so nothing reaches the
 * database while the screens are reviewed. The Supabase container replaces this later.
 */
export const createMockMoneyContainer = (
  start: MoneyMockStart,
  now: Date,
  reader: ReceiptReader = mockReceiptReader,
) => {
  const seed = start === 'sample' ? createMoneyMocks(now) : createEmptyMoneySeed()
  return fromSeed(seed, reader)
}

/**
 * Money's first screen, read on the server. `today` is the phone's wall-clock time as text,
 * because a Date would cross to the browser as an instant and land on the wrong day.
 */
export type MoneyStart = { overview: MoneyOverview; today: string }

/** The household Money writes into, and the two people in it, as names for the screens. */
export type MoneyHousehold = { householdId: string; people: MoneyPeople }

/**
 * The same use cases on Supabase repositories, built on the server for one request. `client`
 * must act as the signed-in person, so RLS decides what they can see (ADR-0008).
 */
export const createSupabaseMoneyContainer = (
  client: MoneyDb['client'],
  { householdId, people }: MoneyHousehold,
) => {
  const db: MoneyDb = { client, householdId, userId: people.me.id }
  return createMoneyContainer(
    {
      categories: createSupabaseCategoryRepository(db),
      transactions: createSupabaseTransactionRepository(db),
      rules: createSupabaseMerchantRuleRepository(db),
      expenses: createSupabaseSharedExpenseRepository(db),
      sharedRules: createSupabaseSharedRuleRepository(db),
      settlements: createSupabaseSettlementRepository(db),
      pots: createSupabasePotRepository(db),
      friends: createSupabaseFriendRepository(db),
      friendBills: createSupabaseFriendBillRepository(db),
      scans: createSupabaseScanRepository(db),
      presets: createSupabaseSplitPresetRepository(db),
    },
    { people },
  )
}

/**
 * What the browser calls to reach the database: one server action per use case. `today` goes as
 * the phone's wall-clock time, because the server runs in another time zone.
 */
export type MoneyServerActions = Omit<MoneyContainer, 'getOverview' | 'readReceipt'> & {
  getOverview: (input: { month: string; today: string }) => Promise<MoneyOverview>
}

/**
 * The container the screens use once Money keeps its data in Supabase. It has the same shape as
 * the mock one, so the screens don't change: each use case is a server action instead of a
 * function in the browser. Reading a receipt still checks the photo here before sending it.
 */
export const createDatabaseMoneyContainer = (
  actions: MoneyServerActions,
  reader: ReceiptReader,
): MoneyContainer => ({
  ...actions,
  getOverview: ({ month, today }) => actions.getOverview({ month, today: toLocalDateTime(today) }),
  readReceipt: readReceipt({ reader }),
})
