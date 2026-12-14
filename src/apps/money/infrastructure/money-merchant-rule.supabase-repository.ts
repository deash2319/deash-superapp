import type { MerchantRuleRepository } from '../application/money-merchant-rule.repository'
import { mapRows, merchantRuleRow, merchantRuleRowSchema, toMerchantRule } from './money.mappers'
import { moneyTable, readAll, unwrap, type MoneyDb } from './money-rows.supabase-repository'

/** Your merchant rules in `money.merchant_rules`; private like Mine (ADR-0008). */
export const createSupabaseMerchantRuleRepository = (db: MoneyDb): MerchantRuleRepository => ({
  listOwn: async () => {
    const rows = await readAll('list merchant rules', (from, to) =>
      moneyTable(db, 'merchant_rules')
        .select('id, owner_id, match, category_id')
        .eq('owner_id', db.userId)
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    return mapRows(merchantRuleRowSchema, rows, toMerchantRule)
  },

  save: async (rule) => {
    // One live rule per set of words: a new pick for the same merchant moves the rule.
    const moved = unwrap(
      await moneyTable(db, 'merchant_rules')
        .update({ category_id: rule.categoryId })
        .eq('owner_id', rule.ownerId)
        .eq('match', rule.match)
        .eq('is_deleted', false)
        .select('id'),
      'move merchant rule',
    ) as unknown[]
    if (moved.length > 0) return
    unwrap(
      await moneyTable(db, 'merchant_rules').insert(merchantRuleRow(rule, db)),
      'add merchant rule',
    )
  },
})
