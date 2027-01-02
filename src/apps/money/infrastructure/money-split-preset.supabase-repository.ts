import type { SplitPresetRepository } from '../application/money-split-preset.repository'
import {
  mapRows,
  splitPresetChanges,
  splitPresetRow,
  splitPresetRowSchema,
  toSplitPreset,
} from './money.mappers'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

/** The split slider's stops in `money.split_presets`; RLS keeps them inside the household. */
export const createSupabaseSplitPresetRepository = (db: MoneyDb): SplitPresetRepository => ({
  list: async () => {
    const rows = await readAll('list split stops', (from, to) =>
      moneyTable(db, 'split_presets')
        .select('id, person_id, percent')
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    return mapRows(splitPresetRowSchema, rows, toSplitPreset)
  },

  everMade: async () => {
    // Deleted rows count too, so removed stops don't come back.
    const any = unwrap(
      await moneyTable(db, 'split_presets')
        .select('id')
        .eq('household_id', db.householdId)
        .range(0, 0),
      'check split stops',
    ) as unknown[]
    return any.length > 0
  },

  add: async (presets) => {
    unwrap(
      await moneyTable(db, 'split_presets').insert(
        presets.map((preset) => splitPresetRow(preset, db)),
      ),
      'add split stops',
    )
  },

  save: (preset) =>
    saveRow(db, 'split_presets', preset.id, splitPresetChanges(preset), splitPresetRow(preset, db)),

  softDelete: async (id) => {
    unwrap(
      await moneyTable(db, 'split_presets').update(softDeleted(db)).eq('id', id),
      'delete split stop',
    )
  },
})
