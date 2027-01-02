import type { SharedRuleRepository } from '../application/money-shared-rule.repository'
import { moneyTable, unwrap, type MoneyDb } from './money-rows.supabase-repository'

/** Runs a change and logs what goes wrong, without the words of any bill. */
const orLog = async (change: () => Promise<void>) => {
  try {
    await change()
  } catch (error) {
    console.error('money: correction not kept', error instanceof Error ? error.message : error)
  }
}

/** What the sorting was taught, in `money.shared_category_rules`. Both of you see and change it. */
export const createSupabaseSharedRuleRepository = (db: MoneyDb): SharedRuleRepository => {
  const live = (categoryId: string) =>
    moneyTable(db, 'shared_category_rules')
      .update({ category_id: categoryId })
      .eq('household_id', db.householdId)
      .eq('is_deleted', false)
  return {
    save: ({ match, categoryId }) =>
      orLog(async () => {
        const moved = unwrap(
          await live(categoryId).eq('match', match).select('id'),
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
      }),

    moveCategory: (fromId, toId) =>
      orLog(async () => {
        unwrap(await live(toId).eq('category_id', fromId), 'move what descriptions mean')
      }),
  }
}
