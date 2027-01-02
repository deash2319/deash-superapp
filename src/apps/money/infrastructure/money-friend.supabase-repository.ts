import { z } from 'zod'
import type { FriendRepository } from '../application/money-friend.repository'
import {
  callMoney,
  moneyTable,
  readAll,
  saveRow,
  softDeleted,
  unwrap,
  type MoneyDb,
} from './money-rows.supabase-repository'
import {
  friendChanges,
  friendGroupChanges,
  friendGroupMemberRow,
  friendGroupMemberRowSchema,
  friendGroupRow,
  friendGroupRowSchema,
  friendPaymentRowSchema,
  friendRow,
  friendRowSchema,
  mapRows,
  toFriend,
  toFriendPayment,
} from './money.mappers'

const FRIEND_COLUMNS = 'id, name, colour, paynow_name, is_deleted, created_at'
const GROUP_COLUMNS = 'id, name, icon, created_at'
const MEMBER_COLUMNS = 'id, group_id, friend_id'
const PAYMENT_COLUMNS = 'id, friend_id, member_id, direction, amount_cents, paid_on, created_at'

const recordedSchema = z.enum(['saved', 'not-found', 'changed-meanwhile'])
const undoneSchema = z.enum(['saved', 'not-found'])

/**
 * Saved friends, their groups and payments, in the `money` schema. Both of you see and can change
 * every row; RLS keeps them inside the household. A payment goes through a database function, so
 * it and what it settles are saved together or not at all.
 */
export const createSupabaseFriendRepository = (db: MoneyDb): FriendRepository => {
  const membersOf = async (groupId: string) =>
    mapRows(
      friendGroupMemberRowSchema,
      unwrap(
        await moneyTable(db, 'friend_group_members')
          .select(MEMBER_COLUMNS)
          .eq('group_id', groupId)
          .eq('is_deleted', false),
        'list who is in a group',
      ) as unknown[],
      (row) => row,
    )

  return {
    listFriends: async () =>
      mapRows(
        friendRowSchema,
        await readAll('list friends', (from, to) =>
          moneyTable(db, 'friends').select(FRIEND_COLUMNS).order('id').range(from, to),
        ),
        toFriend,
      ),

    saveFriend: async (friend) => {
      const removed = friend.isRemoved
        ? softDeleted(db)
        : { is_deleted: false, deleted_at: null, deleted_by: null }
      await saveRow(
        db,
        'friends',
        friend.id,
        { ...friendChanges(friend), ...removed },
        friendRow(friend, db),
      )
    },

    listGroups: async () => {
      const [groups, members] = await Promise.all([
        readAll('list friend groups', (from, to) =>
          moneyTable(db, 'friend_groups')
            .select(GROUP_COLUMNS)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
        readAll('list who is in groups', (from, to) =>
          moneyTable(db, 'friend_group_members')
            .select(MEMBER_COLUMNS)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
      ])
      const memberRows = mapRows(friendGroupMemberRowSchema, members, (row) => row)
      return mapRows(friendGroupRowSchema, groups, (row) => ({
        id: row.id,
        name: row.name,
        icon: row.icon,
        friendIds: memberRows
          .filter((each) => each.group_id === row.id)
          .map((each) => each.friend_id)
          .sort(),
        createdAt: row.created_at,
      }))
    },

    saveGroup: async (group) => {
      await saveRow(
        db,
        'friend_groups',
        group.id,
        friendGroupChanges(group),
        friendGroupRow(group, db),
      )
      const before = await membersOf(group.id)
      const removed = before.filter((row) => !group.friendIds.includes(row.friend_id))
      if (removed.length > 0) {
        unwrap(
          await moneyTable(db, 'friend_group_members')
            .update(softDeleted(db))
            .in(
              'id',
              removed.map((row) => row.id),
            ),
          'take friends out of a group',
        )
      }
      const added = group.friendIds.filter((id) => !before.some((row) => row.friend_id === id))
      if (added.length > 0) {
        unwrap(
          await moneyTable(db, 'friend_group_members').insert(
            added.map((friendId) => friendGroupMemberRow(group.id, friendId, db)),
          ),
          'put friends in a group',
        )
      }
    },

    softDeleteGroup: async (id) => {
      unwrap(
        await moneyTable(db, 'friend_groups').update(softDeleted(db)).eq('id', id),
        'delete a friend group',
      )
    },

    listPayments: async () =>
      mapRows(
        friendPaymentRowSchema,
        await readAll('list friends’ payments', (from, to) =>
          moneyTable(db, 'friend_payments')
            .select(PAYMENT_COLUMNS)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
        toFriendPayment,
      ),

    recordPayment: async (payment, { balanceCents, settles }) =>
      recordedSchema.parse(
        unwrap(
          await callMoney(db, 'record_friend_payment', {
            p_id: payment.id,
            p_friend: payment.friendId,
            p_member: payment.memberId,
            p_direction: payment.direction,
            p_amount_cents: payment.amountCents,
            p_paid_on: payment.paidOn,
            p_balance: balanceCents,
            p_settles: settles,
          }),
          'record a friend’s payment',
        ),
      ),

    undoPayment: async (id) =>
      undoneSchema.parse(
        unwrap(
          await callMoney(db, 'undo_friend_payment', { p_id: id }),
          'take back a friend’s payment',
        ),
      ),
  }
}
