import type { PotRepository } from '../application/money-pot.repository'
import {
  mapRows,
  potChanges,
  potContributionChanges,
  potContributionRow,
  potContributionRowSchema,
  potRow,
  potRowSchema,
  toPot,
  toPotContribution,
} from './money.mappers'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

const POT_COLUMNS = 'id, name, target_cents, target_on, created_at'

/** Shared savings pots in `money.pots`, and the money put in or taken out in `pot_contributions`. */
export const createSupabasePotRepository = (db: MoneyDb): PotRepository => ({
  listPots: async () => {
    const rows = await readAll('list pots', (from, to) =>
      moneyTable(db, 'pots')
        .select(POT_COLUMNS)
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    return mapRows(potRowSchema, rows, toPot)
  },

  findPot: async (id) => {
    const row = unwrap(
      await moneyTable(db, 'pots')
        .select(POT_COLUMNS)
        .eq('id', id)
        .eq('is_deleted', false)
        .maybeSingle(),
      'find pot',
    )
    return row ? toPot(potRowSchema.parse(row)) : null
  },

  savePot: (pot) => saveRow(db, 'pots', pot.id, potChanges(pot), potRow(pot, db)),

  softDeletePot: async (id) => {
    unwrap(await moneyTable(db, 'pots').update(softDeleted(db)).eq('id', id), 'delete pot')
  },

  listContributions: async () => {
    const rows = await readAll('list pot contributions', (from, to) =>
      moneyTable(db, 'pot_contributions')
        .select('id, pot_id, member_id, amount_cents, added_on, note, created_at')
        .eq('is_deleted', false)
        .order('id')
        .range(from, to),
    )
    return mapRows(potContributionRowSchema, rows, toPotContribution)
  },

  saveContribution: (contribution) =>
    saveRow(
      db,
      'pot_contributions',
      contribution.id,
      potContributionChanges(contribution),
      potContributionRow(contribution, db),
    ),

  softDeleteContribution: async (id) => {
    unwrap(
      await moneyTable(db, 'pot_contributions').update(softDeleted(db)).eq('id', id),
      'delete pot contribution',
    )
  },
})
