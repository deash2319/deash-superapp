import type { Result } from '@/lib/result'
import { categoryByRules } from '../domain/money-merchant-rule.entity'
import { readStatementCsv } from '../domain/money-statement.entity'
import type { MoneyError } from '../domain/money.constants'
import type { MerchantRuleRepository } from './money-merchant-rule.repository'
import type { TransactionRepository } from './money-transaction.repository'
import type { Clock, MoneyPeople, NewId } from './money.ports'

export type ImportSummary = {
  added: number
  /** Lines imported before, including ones you deleted since. */
  alreadyThere: number
  /** Card bill payments, which are not spending. */
  skippedPayments: number
  /** How many of the added lines your merchant rules sorted. */
  sorted: number
}

type ImportStatementDeps = {
  people: MoneyPeople
  transactions: TransactionRepository
  rules: MerchantRuleRepository
  newId: NewId
  now: Clock
}

/** Adds a CSV bank or card statement to Mine, skipping lines already imported. */
export const importStatement =
  ({ people, transactions, rules, newId, now }: ImportStatementDeps) =>
  async (csv: string): Promise<Result<ImportSummary, MoneyError>> => {
    const read = readStatementCsv(csv)
    if (!read.ok) return { ok: false, error: read.error }

    const [known, ownRules] = await Promise.all([transactions.importedRefs(), rules.listOwn()])
    const fresh = read.value.lines.filter((line) => !known.has(line.sourceRef))
    const createdAt = now()
    let sorted = 0
    for (const line of fresh) {
      const categoryId = line.kind === 'income' ? null : categoryByRules(ownRules, line.description)
      if (categoryId !== null) sorted += 1
      await transactions.save({
        id: newId(),
        ownerId: people.me.id,
        spentOn: line.spentOn,
        description: line.description,
        amountCents: line.amountCents,
        kind: line.kind,
        categoryId,
        note: null,
        source: 'statement',
        sourceRef: line.sourceRef,
        createdAt,
      })
    }
    return {
      ok: true,
      value: {
        added: fresh.length,
        alreadyThere: read.value.lines.length - fresh.length,
        skippedPayments: read.value.skippedPayments,
        sorted,
      },
    }
  }
