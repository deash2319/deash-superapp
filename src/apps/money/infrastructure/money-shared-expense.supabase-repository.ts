import type { SharedExpenseRepository } from '../application/money-shared-expense.repository'
import type { SplitItem } from '../domain/money-shared-expense.entity'
import {
  mapRows,
  scannedExpenseChanges,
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
  'id, spent_on, description, amount_cents, original_currency, original_amount, original_rate, is_estimate, category_id, category_set_by, sort_tries, paid_by, other_owes_cents, other_owes_percent, service_percent, gst_percent, settled_by, scan_id, note, created_by, created_at'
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

  const findOne = async (column: 'id' | 'scan_id', value: string) => {
    const found = unwrap(
      await moneyTable(db, 'shared_expenses')
        .select(EXPENSE_COLUMNS)
        .eq(column, value)
        .eq('is_deleted', false)
        .maybeSingle(),
      'find shared expense',
    )
    if (!found) return null
    const row = sharedExpenseRowSchema.parse(found)
    return toSharedExpense(row, groupByExpense(await liveItemsOf(row.id)).get(row.id) ?? [])
  }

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

    findById: (id) => findOne('id', id),
    findByScan: (scanId) => findOne('scan_id', scanId),

    save: async (expense, { keepsCategory } = { keepsCategory: false }) => {
      const { category_id, ...changes } = expense.scanId
        ? scannedExpenseChanges(expense)
        : sharedExpenseChanges(expense)
      // The bill first, as its items point at it; then the items, matched by id.
      await saveRow(
        db,
        'shared_expenses',
        expense.id,
        keepsCategory ? changes : { ...changes, category_id },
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

    moveCategory: async (fromId, toId) => {
      unwrap(
        await moneyTable(db, 'shared_expenses')
          .update({ category_id: toId })
          .eq('category_id', fromId)
          .eq('is_deleted', false),
        'move bills to another category',
      )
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
