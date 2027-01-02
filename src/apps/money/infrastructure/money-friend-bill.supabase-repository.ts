import type { FriendBillRepository } from '../application/money-friend.repository'
import type { FriendShare } from '../domain/money-friend.entity'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'
import {
  friendBillChanges,
  friendBillRow,
  friendBillRowSchema,
  friendRowSchema,
  friendShareChanges,
  friendShareRow,
  friendShareRowSchema,
  mapRows,
  toFriendBill,
  toFriendShare,
} from './money.mappers'

const BILL_COLUMNS =
  'id, owed_to, paid_by_friend, spent_on, description, note, amount_cents, present, created_by, created_at'
const SHARE_COLUMNS =
  'id, bill_id, friend_id, member_id, direction, owes_cents, settled_by, position'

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
 * household.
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

  const addShares = async (billId: string, added: readonly FriendShare[]) => {
    const friends = unwrap(
      await moneyTable(db, 'friends')
        .select('id, name')
        .in(
          'id',
          added.map(({ friendId }) => friendId),
        ),
      'find the friends on a bill',
    ) as unknown[]
    const names = new Map(
      mapRows(friendRowSchema.pick({ id: true, name: true }), friends, ({ id, name }) => [
        id,
        name,
      ]),
    )
    unwrap(
      await moneyTable(db, 'friend_shares').insert(
        added.map((share) =>
          friendShareRow(share, { billId, name: names.get(share.friendId) ?? 'Friend' }, db),
        ),
      ),
      'add what is owed for a bill',
    )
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

    findById: async (id) => {
      const row = unwrap(
        await moneyTable(db, 'friend_bills')
          .select(BILL_COLUMNS)
          .eq('id', id)
          .eq('is_deleted', false)
          .maybeSingle(),
        'find friend bill',
      )
      if (!row) return null
      const shares = groupByBill(await liveSharesOf(id)).get(id) ?? []
      return toFriendBill(friendBillRowSchema.parse(row), shares)
    },

    save: async (bill) => {
      // The bill first, as its shares point at it; then the shares, matched by id.
      await saveRow(db, 'friend_bills', bill.id, friendBillChanges(bill), friendBillRow(bill, db))
      const existing = new Set(
        mapRows(friendShareRowSchema, await liveSharesOf(bill.id), (row) => row.id),
      )
      const kept = new Set(bill.shares.map(({ id }) => id))
      const removed = [...existing].filter((id) => !kept.has(id))
      if (removed.length > 0) {
        unwrap(
          await moneyTable(db, 'friend_shares').update(softDeleted(db)).in('id', removed),
          'remove friends from a bill',
        )
      }
      for (const share of bill.shares.filter(({ id }) => existing.has(id))) {
        unwrap(
          await moneyTable(db, 'friend_shares')
            .update(friendShareChanges(share))
            .eq('id', share.id),
          'change what is owed for a bill',
        )
      }
      const added = bill.shares.filter(({ id }) => !existing.has(id))
      if (added.length > 0) await addShares(bill.id, added)
    },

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
