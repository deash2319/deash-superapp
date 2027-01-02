import type { SharedRuleRepository } from '../application/money-shared-rule.repository'
import { moneyTable, unwrap, type MoneyDb } from './money-rows.supabase-repository'

/** What the sorting was taught, in `money.shared_category_rules`. Both of you see and change it. */
export const createSupabaseSharedRuleRepository = (db: MoneyDb): SharedRuleRepository => ({
  save: async ({ match, categoryId }) => {
    const moved = unwrap(
      await moneyTable(db, 'shared_category_rules')
        .update({ category_id: categoryId })
        .eq('household_id', db.householdId)
        .eq('match', match)
        .eq('is_deleted', false)
        .select('id'),
      'change what a description means',
    ) as unknown[]
    if (moved.length > 0) return
    unwrap(
      await moneyTable(db, 'shared_category_rules').insert({
        household_id: db.householdId,
        created_by: db.userId,
        match,
        category_id: categoryId,
      }),
      'remember what a description means',
    )
  },
})
