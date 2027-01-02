import type { CategoryRepository } from '../application/money-category.repository'
import {
  categoryChanges,
  categoryRow,
  categoryRowSchema,
  mapRows,
  toCategory,
} from './money.mappers'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

export const CATEGORY_COLUMNS =
  'id, owner_id, name, icon, parent_id, monthly_budget_cents, position, split_person_id, split_percent'

/**
 * Categories in `money.categories`. RLS returns the household's shared ones and only your own
 * private ones (ADR-0008), so the reads need no owner filter of their own.
 */
export const createSupabaseCategoryRepository = (db: MoneyDb): CategoryRepository => ({
  listVisible: async () => {
    const rows = await readAll('list categories', (from, to) =>
      moneyTable(db, 'categories')
        .select(CATEGORY_COLUMNS)
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    return mapRows(categoryRowSchema, rows, toCategory)
  },

  everMade: async () => {
    // Deleted rows count too, so a person who removed every category doesn't get starters back.
    const mine = unwrap(
      await moneyTable(db, 'categories').select('id').eq('owner_id', db.userId).range(0, 0),
      'check own categories',
    ) as unknown[]
    const us = unwrap(
      await moneyTable(db, 'categories')
        .select('id')
        .eq('household_id', db.householdId)
        .is('owner_id', null)
        .range(0, 0),
      'check shared categories',
    ) as unknown[]
    return { mine: mine.length > 0, us: us.length > 0 }
  },

  findDeleted: async (id) => {
    const found = unwrap(
      await moneyTable(db, 'categories')
        .select(CATEGORY_COLUMNS)
        .eq('id', id)
        .eq('is_deleted', true)
        .is('owner_id', null)
        .maybeSingle(),
      'find a deleted category',
    )
    return found ? toCategory(categoryRowSchema.parse(found)) : null
  },

  add: async (categories) => {
    unwrap(
      await moneyTable(db, 'categories').insert(
        categories.map((category) => categoryRow(category, db)),
      ),
      'add categories',
    )
  },

  save: (category) =>
    saveRow(db, 'categories', category.id, categoryChanges(category), categoryRow(category, db)),

  softDelete: async (id) => {
    // DECISION: rows that used the category lose it first. The access rules only accept rows
    // that point at a live category, so a row left pointing at a deleted one could never be
    // edited or deleted again. RLS limits each update to rows this person may change, and a
    // private category is only ever used by its owner's own rows.
    unwrap(
      await moneyTable(db, 'transactions')
        .update({ category_id: null })
        .eq('category_id', id)
        .eq('is_deleted', false),
      'clear category from transactions',
    )
    unwrap(
      await moneyTable(db, 'shared_expenses')
        .update({ category_id: null })
        .eq('category_id', id)
        .eq('is_deleted', false),
      'clear category from shared expenses',
    )
    // A rule must name a category, so rules that filed into this one stop.
    unwrap(
      await moneyTable(db, 'merchant_rules')
        .update(softDeleted(db))
        .eq('category_id', id)
        .eq('is_deleted', false),
      'stop merchant rules',
    )
    unwrap(
      await moneyTable(db, 'categories').update(softDeleted(db)).eq('id', id),
      'delete category',
    )
  },
})
