import { describe, expect, it } from 'vitest'
import { createMemoryFriendBillRepository } from './money-friend-bill.memory-repository'
import { deleteFriendBill } from './money-delete-friend-bill.use-case'

describe('deleteFriendBill', () => {
  it('removes a bill once', async () => {
    const friends = createMemoryFriendBillRepository([
      {
        id: 'f1',
        owedTo: 'me',
        spentOn: '2026-12-10',
        description: 'Hotpot',
        note: null,
        people: [],
        createdBy: 'me',
        createdAt: new Date(2026, 11, 10),
      },
    ])
    const run = deleteFriendBill({ friends })
    expect(await run('f1')).toEqual({ ok: true, value: null })
    expect(await friends.list()).toEqual([])
    expect(await run('f1')).toEqual({ ok: false, error: 'not-found' })
  })
})
