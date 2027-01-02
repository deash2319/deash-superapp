import { z } from 'zod'
import type { FriendBillRepository } from '../application/money-friend.repository'
import type { FriendShare } from '../domain/money-friend.entity'
import {
  callMoney,
  moneyTable,
  readAll,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'
import {
  friendBillRow,
  friendBillRowSchema,
  friendShareRow,
  friendShareRowSchema,
  mapRows,
  toFriendBill,
  toFriendShare,
} from './money.mappers'

const BILL_COLUMNS =
  'id, owed_to, paid_by_friend, spent_on, description, note, amount_cents, present, scan_id, created_by, created_at'
const SHARE_COLUMNS =
  'id, bill_id, friend_id, member_id, direction, owes_cents, settled_by, position'

const savedSchema = z.enum(['saved', 'not-found'])

const groupByBill = (rows: unknown[]) => {
  const shares = new Map<string, FriendShare[]>()
  mapRows(friendShareRowSchema, rows, (row) => ({
    billId: row.bill_id,
    share: toFriendShare(row),
  })).forEach(({ billId, share }) => shares.set(billId, [...(shares.get(billId) ?? []), share]))
  return shares
}

/**
 * Bills with friends in `money.friend_bills`, with what each friend and one of you owe each other
 * in `money.friend_shares`. Both of you see and can change every row; RLS keeps them inside the
 * household. A bill is saved by a database function, so it and its shares are never half changed.
 */
export const createSupabaseFriendBillRepository = (db: MoneyDb): FriendBillRepository => {
  const liveSharesOf = async (billId: string) =>
    unwrap(
      await moneyTable(db, 'friend_shares')
        .select(SHARE_COLUMNS)
        .eq('bill_id', billId)
        .eq('is_deleted', false),
      'list what is owed for a bill',
    ) as unknown[]

  const findOne = async (column: 'id' | 'scan_id', value: string) => {
    const found = unwrap(
      await moneyTable(db, 'friend_bills')
        .select(BILL_COLUMNS)
        .eq(column, value)
        .eq('is_deleted', false)
        .maybeSingle(),
      'find friend bill',
    )
    if (!found) return null
    const row = friendBillRowSchema.parse(found)
    return toFriendBill(row, groupByBill(await liveSharesOf(row.id)).get(row.id) ?? [])
  }

  return {
    list: async () => {
      const [bills, shares] = await Promise.all([
        readAll('list friend bills', (from, to) =>
          moneyTable(db, 'friend_bills')
            .select(BILL_COLUMNS)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
        readAll('list what friends owe', (from, to) =>
          moneyTable(db, 'friend_shares')
            .select(SHARE_COLUMNS)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
      ])
      const byBill = groupByBill(shares)
      return mapRows(friendBillRowSchema, bills, (row) =>
        toFriendBill(row, byBill.get(row.id) ?? []),
      )
    },

    findById: (id) => findOne('id', id),
    findByScan: (scanId) => findOne('scan_id', scanId),

    save: async (bill) =>
      savedSchema.parse(
        unwrap(
          await callMoney(db, 'save_friend_bill', {
            p_bill: friendBillRow(bill, db),
            p_shares: bill.shares.map(friendShareRow),
          }),
          'save a friends’ bill',
        ),
      ),

    softDelete: async (id) => {
      unwrap(
        await moneyTable(db, 'friend_bills').update(softDeleted(db)).eq('id', id),
        'delete friend bill',
      )
      unwrap(
        await moneyTable(db, 'friend_shares')
          .update(softDeleted(db))
          .eq('bill_id', id)
          .eq('is_deleted', false),
        'delete what is owed for a bill',
      )
    },
  }
}
