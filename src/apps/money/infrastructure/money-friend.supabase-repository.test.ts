import { describe, expect, it } from 'vitest'
import type { Friend, FriendGroup, FriendPayment } from '../domain/money-friend.entity'
import { createSupabaseFriendRepository } from './money-friend.supabase-repository'
import { fakeDb, HOUSEHOLD, live, ME, NOW } from './money-test-rows.fixture'

const robin: Friend = {
  id: 'robin',
  name: 'Robin',
  colour: 2,
  paynowName: 'TAN R',
  isRemoved: false,
  createdAt: NOW,
}
const crew: FriendGroup = {
  id: 'crew',
  name: 'Crew',
  icon: '💃',
  friendIds: ['robin', 'sam'],
  createdAt: NOW,
}
const payment: FriendPayment = {
  id: 'pay',
  friendId: 'robin',
  memberId: ME,
  direction: 'to-member',
  amountCents: 4000,
  paidOn: '2026-12-12',
  createdAt: NOW,
}

const setup = () => {
  const fake = fakeDb()
  return { ...fake, friends: createSupabaseFriendRepository(fake.db) }
}

describe('Supabase friends', () => {
  it('saves a friend, then reads them back the same', async () => {
    const { friends, rows } = setup()
    await friends.saveFriend(robin)
    expect(await friends.listFriends()).toEqual([robin])
    expect(rows('money.friends')[0]).toMatchObject({ household_id: HOUSEHOLD, created_by: ME })
  })

  it('a removed friend is marked as deleted, still read, and can come back', async () => {
    const { friends, rows } = setup()
    await friends.saveFriend(robin)
    await friends.saveFriend({ ...robin, isRemoved: true })
    expect(rows('money.friends')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
    expect(await friends.listFriends()).toEqual([{ ...robin, isRemoved: true }])
    await friends.saveFriend(robin)
    expect(rows('money.friends')[0]).toMatchObject({ is_deleted: false, deleted_at: null })
  })
})

describe('Supabase friend groups', () => {
  it('saves a group, then changes who is in it without adding anyone twice', async () => {
    const { friends, rows } = setup()
    await friends.saveGroup(crew)
    expect(await friends.listGroups()).toEqual([crew])
    await friends.saveGroup({ ...crew, name: 'Dancers', friendIds: ['sam', 'kit'] })
    expect(await friends.listGroups()).toEqual([
      { ...crew, name: 'Dancers', friendIds: ['kit', 'sam'] },
    ])
    expect(rows('money.friend_group_members')).toHaveLength(3)
    expect(rows('money.friend_group_members')[0]).toMatchObject({ is_deleted: true })
  })

  it('soft-deletes a group', async () => {
    const { friends, rows } = setup()
    await friends.saveGroup(crew)
    await friends.softDeleteGroup('crew')
    expect(await friends.listGroups()).toEqual([])
    expect(rows('money.friend_groups')[0]).toMatchObject({ is_deleted: true, deleted_by: ME })
  })
})

describe('Supabase friend payments', () => {
  it('records one through the database function, with what the screen showed', async () => {
    const { friends, onCall } = setup()
    const calls: unknown[] = []
    onCall('money.record_friend_payment', (values) => {
      calls.push(values)
      return 'changed-meanwhile'
    })
    const seen = { balanceCents: 4000, settles: ['s1', 's2'] }
    expect(await friends.recordPayment(payment, seen)).toBe('changed-meanwhile')
    expect(calls).toEqual([
      {
        p_id: 'pay',
        p_friend: 'robin',
        p_member: ME,
        p_direction: 'to-member',
        p_amount_cents: 4000,
        p_paid_on: '2026-12-12',
        p_balance: 4000,
        p_settles: ['s1', 's2'],
      },
    ])
  })

  it('undoes one the same way, and a failure throws', async () => {
    const { friends, onCall } = setup()
    await expect(friends.undoPayment('pay')).rejects.toThrow('take back a friend’s payment failed')
    onCall('money.undo_friend_payment', ({ p_id }) => (p_id === 'pay' ? 'saved' : 'not-found'))
    expect(await friends.undoPayment('pay')).toBe('saved')
    expect(await friends.undoPayment('other')).toBe('not-found')
  })

  it('lists payments that were not undone', async () => {
    const fake = fakeDb({
      'money.friend_payments': [
        {
          ...live,
          id: 'pay',
          friend_id: 'robin',
          member_id: ME,
          direction: 'to-member',
          amount_cents: 4000,
          paid_on: '2026-12-12',
          created_at: NOW.toISOString(),
        },
        { ...live, id: 'undone', is_deleted: true },
      ],
    })
    const friends = createSupabaseFriendRepository(fake.db)
    expect(await friends.listPayments()).toEqual([payment])
  })
})
