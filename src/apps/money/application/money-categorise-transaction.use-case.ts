import type { Result } from '@/lib/result'
import { merchantKey } from '../domain/money-merchant-rule.entity'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import type { MoneyError } from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { MerchantRuleRepository } from './money-merchant-rule.repository'
import type { TransactionRepository } from './money-transaction.repository'
import type { MoneyPeople, NewId } from './money.ports'

export type CategoriseInput = {
  transactionId: string
  categoryId: string
  /** Also file every later charge from this merchant here, and any uncategorised ones now. */
  remember: boolean
}

type CategoriseDeps = {
  people: MoneyPeople
  transactions: TransactionRepository
  categories: CategoryRepository
  rules: MerchantRuleRepository
  newId: NewId
}

/** Puts a charge in one of your categories, and can remember the merchant for next time. */
export const categoriseTransaction =
  ({ people, transactions, categories, rules, newId }: CategoriseDeps) =>
  async (input: CategoriseInput): Promise<Result<{ alsoMoved: number }, MoneyError>> => {
    const transaction = await transactions.findById(input.transactionId)
    if (!transaction) return { ok: false, error: 'not-found' }
    const visible = await categories.listVisible()
    const isOwn = visible.some(
      (category) => category.id === input.categoryId && category.ownerId === people.me.id,
    )
    if (!isOwn) return { ok: false, error: 'invalid-input' }

    await transactions.save({ ...transaction, categoryId: input.categoryId })
    if (!input.remember) return { ok: true, value: { alsoMoved: 0 } }

    const match = merchantKey(transaction.description)
    if (match === '') return { ok: true, value: { alsoMoved: 0 } }
    const existing = (await rules.listOwn()).find((rule) => rule.match === match)
    await rules.save({
      id: existing?.id ?? newId(),
      ownerId: people.me.id,
      match,
      categoryId: input.categoryId,
    })

    const loose = (await transactions.listOwn()).filter(
      (row: MoneyTransaction) =>
        row.id !== transaction.id &&
        row.categoryId === null &&
        row.kind !== 'income' &&
        merchantKey(row.description) === match,
    )
    await Promise.all(
      loose.map((row) => transactions.save({ ...row, categoryId: input.categoryId })),
    )
    return { ok: true, value: { alsoMoved: loose.length } }
  }
