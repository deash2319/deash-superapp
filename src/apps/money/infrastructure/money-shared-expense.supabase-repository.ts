import type { SharedExpenseRepository } from '../application/money-shared-expense.repository'
import type { SplitItem } from '../domain/money-shared-expense.entity'
import {
  mapRows,
  sharedExpenseChanges,
  sharedExpenseRow,
  sharedExpenseRowSchema,
  splitItemChanges,
  splitItemRow,
  splitItemRowSchema,
  toSharedExpense,
  toSplitItem,
} from './money.mappers'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

const EXPENSE_COLUMNS =
  'id, spent_on, description, amount_cents, category_id, paid_by, other_owes_cents, other_owes_percent, service_percent, gst_percent, note, created_by, created_at'
const ITEM_COLUMNS = 'id, expense_id, name, amount_cents, for_whom, position'

const groupByExpense = (rows: unknown[]) => {
  const items = new Map<string, SplitItem[]>()
  mapRows(splitItemRowSchema, rows, (row) => ({
    expenseId: row.expense_id,
    item: toSplitItem(row),
  })).forEach(({ expenseId, item }) =>
    items.set(expenseId, [...(items.get(expenseId) ?? []), item]),
  )
  return items
}

/**
 * Us in `money.shared_expenses`, with an itemised bill's lines in `money.split_items`. Both of
 * you see and can change every row; RLS keeps them inside the household.
 */
export const createSupabaseSharedExpenseRepository = (db: MoneyDb): SharedExpenseRepository => {
  const liveItemsOf = async (expenseId: string) =>
    unwrap(
      await moneyTable(db, 'split_items')
        .select(ITEM_COLUMNS)
        .eq('expense_id', expenseId)
        .eq('is_deleted', false),
      'list bill items',
    ) as unknown[]

  return {
    list: async () => {
      const expenses = await readAll('list shared expenses', (from, to) =>
        moneyTable(db, 'shared_expenses')
          .select(EXPENSE_COLUMNS)
          .eq('is_deleted', false)
          .order('id')
          .range(from, to),
      )
      const items = groupByExpense(
        await readAll('list bill items', (from, to) =>
          moneyTable(db, 'split_items')
            .select(ITEM_COLUMNS)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
      )
      return mapRows(sharedExpenseRowSchema, expenses, (row) =>
        toSharedExpense(row, items.get(row.id) ?? []),
      )
    },

    findById: async (id) => {
      const row = unwrap(
        await moneyTable(db, 'shared_expenses')
          .select(EXPENSE_COLUMNS)
          .eq('id', id)
          .eq('is_deleted', false)
          .maybeSingle(),
        'find shared expense',
      )
      if (!row) return null
      const items = groupByExpense(await liveItemsOf(id)).get(id) ?? []
      return toSharedExpense(sharedExpenseRowSchema.parse(row), items)
    },

    save: async (expense) => {
      // The bill first, as its items point at it; then the items, matched by id.
      await saveRow(
        db,
        'shared_expenses',
        expense.id,
        sharedExpenseChanges(expense),
        sharedExpenseRow(expense, db),
      )
      const existing = new Set(
        mapRows(splitItemRowSchema, await liveItemsOf(expense.id), (row) => row.id),
      )
      const kept = new Set(expense.items.map((item) => item.id))
      const removed = [...existing].filter((id) => !kept.has(id))
      if (removed.length > 0) {
        unwrap(
          await moneyTable(db, 'split_items').update(softDeleted(db)).in('id', removed),
          'remove bill items',
        )
      }
      for (const item of expense.items.filter((line) => existing.has(line.id))) {
        unwrap(
          await moneyTable(db, 'split_items').update(splitItemChanges(item)).eq('id', item.id),
          'change bill item',
        )
      }
      const added = expense.items.filter((item) => !existing.has(item.id))
      if (added.length > 0) {
        unwrap(
          await moneyTable(db, 'split_items').insert(
            added.map((item) => splitItemRow(item, expense.id, db)),
          ),
          'add bill items',
        )
      }
    },

    softDelete: async (id) => {
      unwrap(
        await moneyTable(db, 'shared_expenses').update(softDeleted(db)).eq('id', id),
        'delete shared expense',
      )
      unwrap(
        await moneyTable(db, 'split_items')
          .update(softDeleted(db))
          .eq('expense_id', id)
          .eq('is_deleted', false),
        'delete bill items',
      )
    },
  }
}
