import type { CardRepository } from '../application/money-card.repository'
import {
  CARD_CHECK_COLUMNS,
  CARD_COLUMNS,
  cardChanges,
  cardCheckRow,
  cardCheckRowSchema,
  cardRow,
  cardRowSchema,
  MCC_RULE_COLUMNS,
  mccRuleRow,
  mccRuleRowSchema,
  toCard,
  toCardCheck,
  toMccRule,
} from './money-card.mappers'
import { readAll, softDeleted, unwrap, type MoneyDb } from './money-rows.supabase-repository'
import { mapRows } from './money.mappers'

type CardTable = 'cards' | 'card_mcc_rules' | 'card_checks'

/** Postgres's answer when a unique index already has the row: here, a check already ticked. */
const UNIQUE_VIOLATION = '23505'

/**
 * The Cards tab's tables. The client acts as the signed-in person, so RLS decides: both people
 * read every card, only a card's holder changes it and its lists, either ticks a check.
 */
export const createSupabaseCardRepository = (db: MoneyDb): CardRepository => {
  const table = (name: CardTable) => db.client.schema('money').from(name)
  const listLive = async (name: CardTable, columns: string) =>
    readAll(`list ${name}`, (from, to) =>
      table(name).select(columns).eq('is_deleted', false).order('id').range(from, to),
    )
  const findLive = async (name: CardTable, columns: string, id: string) =>
    unwrap(
      await table(name).select(columns).eq('id', id).eq('is_deleted', false).maybeSingle(),
      `find ${name}`,
    )
  const softDelete = async (name: CardTable, id: string) => {
    unwrap(
      await table(name).update(softDeleted(db)).eq('id', id).eq('is_deleted', false),
      `delete ${name}`,
    )
  }

  return {
    listCards: async () => mapRows(cardRowSchema, await listLive('cards', CARD_COLUMNS), toCard),
    findCard: async (id) => {
      const row = await findLive('cards', CARD_COLUMNS, id)
      return row ? toCard(cardRowSchema.parse(row)) : null
    },
    saveCard: async (card) => {
      // Update first, with only the columns an edit may change, so an edit never rewrites who
      // holds the card; add the whole row only when there was nothing to update.
      const updated = unwrap(
        await table('cards')
          .update(cardChanges(card))
          .eq('id', card.id)
          .eq('is_deleted', false)
          .select('id'),
        'update cards',
      ) as unknown[] | null
      if (updated && updated.length > 0) return
      unwrap(await table('cards').insert(cardRow(card, db)), 'insert cards')
    },
    softDeleteCard: (id) => softDelete('cards', id),

    listRules: async () =>
      mapRows(mccRuleRowSchema, await listLive('card_mcc_rules', MCC_RULE_COLUMNS), toMccRule),
    findRule: async (id) => {
      const row = await findLive('card_mcc_rules', MCC_RULE_COLUMNS, id)
      return row ? toMccRule(mccRuleRowSchema.parse(row)) : null
    },
    addRules: async (rules) => {
      unwrap(
        await table('card_mcc_rules').insert(rules.map((rule) => mccRuleRow(rule, db))),
        'insert card_mcc_rules',
      )
    },
    softDeleteRule: (id) => softDelete('card_mcc_rules', id),

    listChecks: async () =>
      mapRows(cardCheckRowSchema, await listLive('card_checks', CARD_CHECK_COLUMNS), toCardCheck),
    findCheck: async (id) => {
      const row = await findLive('card_checks', CARD_CHECK_COLUMNS, id)
      return row ? toCardCheck(cardCheckRowSchema.parse(row)) : null
    },
    findCheckFor: async (cardId, kind, period) => {
      const row = unwrap(
        await table('card_checks')
          .select(CARD_CHECK_COLUMNS)
          .eq('card_id', cardId)
          .eq('kind', kind)
          .eq('period', period)
          .eq('is_deleted', false)
          .maybeSingle(),
        'find card_checks',
      )
      return row ? toCardCheck(cardCheckRowSchema.parse(row)) : null
    },
    addCheck: async (check) => {
      const response = await table('card_checks').insert(cardCheckRow(check, db))
      if (response.error?.code === UNIQUE_VIOLATION) return false
      unwrap(response, 'insert card_checks')
      return true
    },
    softDeleteCheck: (id) => softDelete('card_checks', id),
  }
}
