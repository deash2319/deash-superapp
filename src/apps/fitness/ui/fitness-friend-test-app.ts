import { vi } from 'vitest'
import type { OpenCard } from '../domain/fitness-friend-card.entity'
import type { FriendToday } from '../domain/fitness-friend-link.entity'
import type { FriendsApp } from '../server/fitness-friend.client'

/** For tests and sample screens: a friend's card with a bit of everything. */
export const sampleCard = (change: Partial<OpenCard> = {}): OpenCard => ({
  fc: 1,
  name: 'Ant',
  app: 'LifeLog',
  day: '2027-01-02',
  hour: 21,
  sessions: [{ type: 'run', title: 'East Coast run', minutes: 30, km: 4.7, muscles: ['legs'] }],
  numbers: { protein_g: 103, steps: 10_000 },
  levels: { protein: 2, water: 4 },
  ...change,
})

export const okFriend = (card = sampleCard(), id = 'f1'): FriendToday => ({
  id,
  name: card.name,
  state: 'ok',
  card,
})

/** The server's part of the page, answering well unless a test says otherwise. */
export const createTestFriendsApp = (change: Partial<FriendsApp> = {}): FriendsApp => ({
  read: vi.fn(async () => ({ ok: true as const, value: [okFriend()] })),
  invite: vi.fn(async () => ({
    ok: true as const,
    value: `https://hub.example.com/api/friends#${'a'.repeat(43)}`,
  })),
  join: vi.fn(async () => ({ ok: true as const, value: { name: 'Bee' } })),
  remove: vi.fn(async () => ({ ok: true as const, value: null })),
  saveSharing: vi.fn(async (sharing) => ({
    ok: true as const,
    value: sharing as never,
  })),
  preview: vi.fn(async () => sampleCard({ name: 'Deon' })),
  ...change,
})
