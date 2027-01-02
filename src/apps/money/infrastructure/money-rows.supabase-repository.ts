/**
 * What every Money Supabase repository shares: the client, who is signed in, and small helpers
 * for paging, saving and soft-deleting. Like `money-rows.memory-repository.ts`, but for real.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { RowOwner } from './money.mappers'

/**
 * A client acting as the signed-in person (so RLS applies, ADR-0008), plus their household.
 * Never build one with the service role: that skips RLS and would show the partner's Mine.
 */
export type MoneyDb = RowOwner & { client: SupabaseClient; now?: () => Date }

export type MoneyTable =
  | 'categories'
  | 'transactions'
  | 'merchant_rules'
  | 'shared_expenses'
  | 'split_items'
  | 'settlements'
  | 'pots'
  | 'pot_contributions'
  | 'friends'
  | 'friend_groups'
  | 'friend_group_members'
  | 'friend_payments'
  | 'friend_bills'
  | 'friend_shares'
  | 'split_presets'
  | 'scans'
  | 'scan_items'
  | 'shared_category_rules'

/** A table in the `money` schema. */
export const moneyTable = (db: MoneyDb, table: MoneyTable) => db.client.schema('money').from(table)

/** Calls one of the `money` schema's functions, for what has to be saved all at once. */
export const callMoney = (
  db: MoneyDb,
  name:
    | 'save_friend_bill'
    | 'record_friend_payment'
    | 'undo_friend_payment'
    | 'settle_up'
    | 'undo_settlement'
    | 'save_scan'
    | 'delete_scan',
  values: Record<string, unknown>,
) => db.client.schema('money').rpc(name, values)

type DbResponse = { data: unknown; error: { message: string; code?: string } | null }

/** A database error is unexpected, so it throws and the screen says the save failed. */
export const unwrap = (response: DbResponse, what: string) => {
  if (response.error) {
    throw new Error(
      `money: ${what} failed (${response.error.code ?? ''} ${response.error.message})`,
    )
  }
  return response.data
}

/** Supabase hands back at most 1,000 rows per request. */
export const PAGE_SIZE = 1000

/**
 * Reads every row a query matches, a page at a time, so a long history (years of imported
 * statements) is never cut off at the first 1,000. The query must be ordered for stable pages.
 */
export const readAll = async (
  what: string,
  page: (from: number, to: number) => PromiseLike<DbResponse>,
): Promise<unknown[]> => {
  const rows: unknown[] = []
  let from = 0
  let batch: unknown[]
  do {
    batch = (unwrap(await page(from, from + PAGE_SIZE - 1), what) as unknown[] | null) ?? []
    rows.push(...batch)
    from += PAGE_SIZE
  } while (batch.length === PAGE_SIZE)
  return rows
}

/** The columns a soft delete sets (ADR-0003); nothing is ever removed for real. */
export const softDeleted = (db: MoneyDb) => ({
  is_deleted: true,
  deleted_at: (db.now?.() ?? new Date()).toISOString(),
  deleted_by: db.userId,
})

/**
 * "Save" in every Money port means add it, or replace the one with the same id. This tries the
 * update first, with only the columns an edit may change, and adds the full row only when
 * nothing was there. An upsert would do both in one call, but it writes every column it is
 * given, so an edit would also overwrite who added the row, its owner and when it was added.
 */
export const saveRow = async (
  db: MoneyDb,
  table: MoneyTable,
  id: string,
  changes: Record<string, unknown>,
  newRow: Record<string, unknown>,
) => {
  const updated = unwrap(
    await moneyTable(db, table).update(changes).eq('id', id).select('id'),
    `update ${table}`,
  ) as unknown[] | null
  if (updated && updated.length > 0) return
  unwrap(await moneyTable(db, table).insert(newRow), `insert ${table}`)
}
