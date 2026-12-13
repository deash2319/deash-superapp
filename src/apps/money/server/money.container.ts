import { addToPot } from '../application/money-add-to-pot.use-case'
import { categoriseTransaction } from '../application/money-categorise-transaction.use-case'
import { createMemoryCategoryRepository } from '../application/money-category.memory-repository'
import type { CategoryRepository } from '../application/money-category.repository'
import { deleteCategory } from '../application/money-delete-category.use-case'
import { deleteSharedExpense } from '../application/money-delete-shared-expense.use-case'
import { deleteTransaction } from '../application/money-delete-transaction.use-case'
import { getOverview } from '../application/money-get-overview.use-case'
import { importStatement } from '../application/money-import-statement.use-case'
import { createMemoryMerchantRuleRepository } from '../application/money-merchant-rule.memory-repository'
import type { MerchantRuleRepository } from '../application/money-merchant-rule.repository'
import { createMemoryPotRepository } from '../application/money-pot.memory-repository'
import type { PotRepository } from '../application/money-pot.repository'
import { readReceipt } from '../application/money-read-receipt.use-case'
import { saveCategory } from '../application/money-save-category.use-case'
import { savePot } from '../application/money-save-pot.use-case'
import { saveReceiptSplit } from '../application/money-save-receipt-split.use-case'
import { saveSharedExpense } from '../application/money-save-shared-expense.use-case'
import { saveTransaction } from '../application/money-save-transaction.use-case'
import { createMemorySettlementRepository } from '../application/money-settlement.memory-repository'
import type { SettlementRepository } from '../application/money-settlement.repository'
import { settleUp } from '../application/money-settle-up.use-case'
import { createMemorySharedExpenseRepository } from '../application/money-shared-expense.memory-repository'
import type { SharedExpenseRepository } from '../application/money-shared-expense.repository'
import { createMemoryTransactionRepository } from '../application/money-transaction.memory-repository'
import type { TransactionRepository } from '../application/money-transaction.repository'
import type { Clock, MoneyPeople, NewId, ReceiptReader } from '../application/money.ports'
import {
  createEmptyMoneySeed,
  createMoneyMocks,
  mockReceiptReader,
  type MoneySeed,
} from '../infrastructure/money.mocks'

export type { CategoryDraft } from '../application/money-save-category.use-case'
export type { MoneyOverview } from '../application/money-get-overview.use-case'
export type { PotDraft } from '../application/money-save-pot.use-case'
export type { ReceiptSplitDraft } from '../application/money-save-receipt-split.use-case'
export type { SharedExpenseDraft } from '../application/money-save-shared-expense.use-case'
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
  settlements: SettlementRepository
  pots: PotRepository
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
  const { categories, transactions, rules, expenses, settlements, pots } = repositories
  return {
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
    deleteCategory: deleteCategory({ categories }),
    saveSharedExpense: saveSharedExpense({ people, expenses, categories, newId, now }),
    saveReceiptSplit: saveReceiptSplit({ people, expenses, categories, newId, now }),
    deleteSharedExpense: deleteSharedExpense({ expenses }),
    settleUp: settleUp({ people, expenses, settlements, newId, now }),
    savePot: savePot({ pots, newId, now }),
    addToPot: addToPot({ people, pots, newId, now }),
    readReceipt: readReceipt({ reader }),
  }
}

export type MoneyContainer = ReturnType<typeof createMoneyContainer>

/** What the mock phase starts from: the sample month, or nothing spent yet. */
export type MoneyMockStart = 'sample' | 'empty'

const fromSeed = (seed: MoneySeed, reader: ReceiptReader) => {
  const viewer = seed.people.me.id
  return createMoneyContainer(
    {
      categories: createMemoryCategoryRepository(viewer, seed.categories),
      transactions: createMemoryTransactionRepository(viewer, seed.transactions),
      rules: createMemoryMerchantRuleRepository(viewer, seed.rules),
      expenses: createMemorySharedExpenseRepository(seed.expenses),
      settlements: createMemorySettlementRepository(seed.settlements),
      pots: createMemoryPotRepository({ pots: seed.pots, contributions: seed.contributions }),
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
