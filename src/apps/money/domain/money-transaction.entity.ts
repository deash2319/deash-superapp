import type { TransactionKind } from './money.constants'

/** Where a transaction came from; `statement` rows carry the statement line as `sourceRef`. */
export type TransactionSource = 'app' | 'statement'

/** One of your own charges, refunds or income in Mine. Only its owner can see it. */
export type MoneyTransaction = {
  id: string
  ownerId: string
  /** `YYYY-MM-DD`. */
  spentOn: string
  description: string
  /** Always positive; `kind` says which way it went. */
  amountCents: number
  kind: TransactionKind
  categoryId: string | null
  note: string | null
  source: TransactionSource
  sourceRef: string | null
  createdAt: Date
}

/** How much a transaction adds to the month's spending: refunds count back, income not at all. */
export const spendCents = (transaction: Pick<MoneyTransaction, 'kind' | 'amountCents'>) => {
  if (transaction.kind === 'spend') return transaction.amountCents
  if (transaction.kind === 'refund') return -transaction.amountCents
  return 0
}

export const needsCategory = (transaction: MoneyTransaction) =>
  transaction.kind !== 'income' && transaction.categoryId === null

export const inMonth = <T extends { spentOn: string }>(rows: readonly T[], month: string) =>
  rows.filter((row) => row.spentOn.startsWith(`${month}-`))

/** Newest first; same day falls back to the order they were added. */
export const byNewest = <T extends { spentOn: string; createdAt: Date }>(rows: readonly T[]) =>
  [...rows].sort(
    (a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.getTime() - a.createdAt.getTime(),
  )
