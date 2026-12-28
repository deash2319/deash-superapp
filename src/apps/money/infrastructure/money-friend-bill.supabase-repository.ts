import type { FriendBillRepository } from '../application/money-friend-bill.repository'
import type { FriendShare } from '../domain/money-friend.entity'
import {
  friendBillChanges,
  friendBillRow,
  friendBillRowSchema,
  friendShareChanges,
  friendShareRow,
  friendShareRowSchema,
  mapRows,
  toFriendBill,
  toFriendShare,
} from './money.mappers'
import {
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'

const BILL_COLUMNS = 'id, owed_to, spent_on, description, note, created_by, created_at'
const SHARE_COLUMNS = 'id, bill_id, name, owes_cents, paid_cents, position'

const groupByBill = (rows: unknown[]) => {
  const people = new Map<string, FriendShare[]>()
  mapRows(friendShareRowSchema, rows, (row) => ({
    billId: row.bill_id,
    share: toFriendShare(row),
  })).forEach(({ billId, share }) => people.set(billId, [...(people.get(billId) ?? []), share]))
  return people
}

/**
 * Money to collect in `money.friend_bills`, with each friend in `money.friend_shares`. Both of
 * you see and can change every row; RLS keeps them inside the household.
 */
export const createSupabaseFriendBillRepository = (db: MoneyDb): FriendBillRepository => {
  const liveSharesOf = async (billId: string) =>
    unwrap(
      await moneyTable(db, 'friend_shares')
        .select(SHARE_COLUMNS)
        .eq('bill_id', billId)
        .eq('is_deleted', false),
      'list friends on a bill',
    ) as unknown[]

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
        readAll('list friends', (from, to) =>
          moneyTable(db, 'friend_shares')
            .select(SHARE_COLUMNS)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
      ])
      const people = groupByBill(shares)
      return mapRows(friendBillRowSchema, bills, (row) =>
        toFriendBill(row, people.get(row.id) ?? []),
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
      const people = groupByBill(await liveSharesOf(id)).get(id) ?? []
      return toFriendBill(friendBillRowSchema.parse(row), people)
    },

    save: async (bill) => {
      // The bill first, as its people point at it; then the people, matched by id.
      await saveRow(db, 'friend_bills', bill.id, friendBillChanges(bill), friendBillRow(bill, db))
      const existing = new Set(
        mapRows(friendShareRowSchema, await liveSharesOf(bill.id), (row) => row.id),
      )
      const kept = new Set(bill.people.map(({ id }) => id))
      const removed = [...existing].filter((id) => !kept.has(id))
      if (removed.length > 0) {
        unwrap(
          await moneyTable(db, 'friend_shares').update(softDeleted(db)).in('id', removed),
          'remove friends from a bill',
        )
      }
      for (const share of bill.people.filter(({ id }) => existing.has(id))) {
        unwrap(
          await moneyTable(db, 'friend_shares')
            .update(friendShareChanges(share))
            .eq('id', share.id),
          'change a friend on a bill',
        )
      }
      const added = bill.people.filter(({ id }) => !existing.has(id))
      if (added.length > 0) {
        unwrap(
          await moneyTable(db, 'friend_shares').insert(
            added.map((share) => friendShareRow(share, bill.id, db)),
          ),
          'add friends to a bill',
        )
      }
    },

    setPaid: async (billId, shareId, paidCents) => {
      unwrap(
        await moneyTable(db, 'friend_shares')
          .update({ paid_cents: paidCents })
          .eq('id', shareId)
          .eq('bill_id', billId)
          .eq('is_deleted', false),
        'record a friend’s payment',
      )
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
        'delete friends on a bill',
      )
    },
  }
}
