import type { MemoryPushRow } from './push-subscription.memory-repository'

/** A saved iPhone for Aligner Tracker, owned by `ownerId`, for tests. */
export const createPushRowMock = (overrides: Partial<MemoryPushRow> = {}): MemoryPushRow => ({
  id: 'sub-1',
  ownerId: 'u1',
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/phone-1',
  keys: { p256dh: 'p256dh-1', auth: 'auth-1' },
  userAgent: 'iPhone',
  lastSentAt: null,
  isDeleted: false,
  deletedAt: null,
  ...overrides,
})
