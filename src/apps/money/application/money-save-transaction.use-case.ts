import type { Result } from '@/lib/result'
import { categoryByRules } from '../domain/money-merchant-rule.entity'
import { isDayKey } from '../domain/money-month.entity'
import { cleanNote, cleanText } from '../domain/money-text.entity'
import type { MoneyTransaction } from '../domain/money-transaction.entity'
import {
  MAX_DESCRIPTION_LENGTH,
  NOTE_MAX_LENGTH,
  TRANSACTION_KINDS,
  type MoneyError,
  type TransactionKind,
} from '../domain/money.constants'
import type { CategoryRepository } from './money-category.repository'
import type { MerchantRuleRepository } from './money-merchant-rule.repository'
import type { TransactionRepository } from './money-transaction.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

/** A charge typed in by hand: `id` null adds one, an id edits that one. */
export type TransactionDraft = {
  id: string | null
  spentOn: string
  description: string
  amountCents: number
  kind: TransactionKind
  /** Null on a new charge lets your merchant rules pick one. */
  categoryId: string | null
  note: string | null
}

type SaveTransactionDeps = {
  people: MoneyPeople
  transactions: TransactionRepository
  categories: CategoryRepository
  rules: MerchantRuleRepository
  newId: NewId
  now: Clock
}

/** Adds or edits one of your own charges, refunds or income in Mine. */
export const saveTransaction =
  ({ people, transactions, categories, rules, newId, now }: SaveTransactionDeps) =>
  async (draft: TransactionDraft): Promise<Result<MoneyTransaction, MoneyError>> => {
    const description = cleanText(draft.description, MAX_DESCRIPTION_LENGTH)
    const note = cleanNote(draft.note, NOTE_MAX_LENGTH)
    const isValid =
      description !== null &&
      note !== undefined &&
      isDayKey(draft.spentOn) &&
      Number.isInteger(draft.amountCents) &&
      draft.amountCents > 0 &&
      TRANSACTION_KINDS.includes(draft.kind)
    if (!isValid) return { ok: false, error: 'invalid-input' }

    if (draft.categoryId !== null) {
      const visible = await categories.listVisible()
      const isOwn = visible.some(
        (category) => category.id === draft.categoryId && category.ownerId === people.me.id,
      )
      if (!isOwn) return { ok: false, error: 'invalid-input' }
    }

    const existing = draft.id ? await transactions.findById(draft.id) : null
    if (draft.id && !existing) return { ok: false, error: 'not-found' }

    // A new charge with no category is filed by the person's merchant rules.
    let categoryId = draft.categoryId
    if (categoryId === null && !existing && draft.kind !== 'income') {
      categoryId = categoryByRules(await rules.listOwn(), description)
    }
    const transaction: MoneyTransaction = {
      ...(existing ?? {
        id: newId(),
        ownerId: people.me.id,
        source: 'app',
        sourceRef: null,
        createdAt: now(),
      }),
      spentOn: draft.spentOn,
      description,
      amountCents: draft.amountCents,
      kind: draft.kind,
      categoryId,
      note,
    }
    await transactions.save(transaction)
    return { ok: true, value: transaction }
  }
