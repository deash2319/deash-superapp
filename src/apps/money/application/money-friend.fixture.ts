import type { Friend, FriendBill } from '../domain/money-friend.entity'
import { createMemoryFriendRepositories } from './money-friend.memory-repository'

/** Made-up friends and bills for the friends use cases' tests. */
export const testPeople = {
  me: { id: 'me', name: 'Robin' },
  partner: { id: 'partner', name: 'Sam' },
}

export const testNow = new Date(2026, 11, 12)

export const testFriend = (id: string, overrides: Partial<Friend> = {}): Friend => ({
  id,
  name: id,
  colour: 0,
  paynowName: null,
  isRemoved: false,
  createdAt: testNow,
  ...overrides,
})

/** Tickets: Mei owes $60. Brunch: Mei paid, and `me` owes $20. So Mei owes $40 in all. */
export const testBills: FriendBill[] = [
  {
    id: 'tickets',
    payer: { kind: 'member', id: 'me' },
    spentOn: '2026-12-08',
    description: 'Tickets',
    note: null,
    amountCents: 12_000,
    present: ['me', 'mei'],
    shares: [
      {
        id: 's-tickets',
        friendId: 'mei',
        memberId: 'me',
        direction: 'to-member',
        owesCents: 6000,
        settledBy: null,
        position: 0,
      },
    ],
    scanId: null,
    createdBy: 'me',
    createdAt: testNow,
  },
  {
    id: 'brunch',
    payer: { kind: 'friend', id: 'mei' },
    spentOn: '2026-12-09',
    description: 'Brunch',
    note: null,
    amountCents: 4000,
    present: ['me', 'mei'],
    shares: [
      {
        id: 's-brunch',
        friendId: 'mei',
        memberId: 'me',
        direction: 'to-friend',
        owesCents: 2000,
        settledBy: null,
        position: 0,
      },
    ],
    scanId: null,
    createdBy: 'me',
    createdAt: testNow,
  },
]

export const testFriendRepositories = () =>
  createMemoryFriendRepositories({
    friends: [testFriend('mei'), testFriend('jun', { colour: 1 })],
    groups: [],
    bills: testBills,
    payments: [],
  })
