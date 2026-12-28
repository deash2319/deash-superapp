import { describe, expect, it } from 'vitest'
import { createMemoryPushRepository } from './push-subscription.memory-repository'
import { createPushRowMock } from './push.mocks'

const at = new Date('2026-12-14T10:00:00.000Z')
const draft = {
  appSlug: 'aligner',
  endpoint: 'https://web.push.apple.com/new',
  keys: { p256dh: 'p', auth: 'a' },
  userAgent: null,
}

const setup = () =>
  createMemoryPushRepository({
    ownerId: 'u1',
    seed: [
      createPushRowMock(),
      createPushRowMock({ id: 'sub-2', ownerId: 'u2', endpoint: 'https://b.example/2' }),
    ],
    newId: () => 'sub-new',
    now: () => at,
  })

describe('memory push repository', () => {
  it('adds a new phone for the person saving it', async () => {
    const repo = setup()
    await repo.subscriptions.save(draft)
    expect(repo.all().find((row) => row.id === 'sub-new')).toMatchObject({
      ownerId: 'u1',
      endpoint: draft.endpoint,
    })
  })

  it('refreshes the keys of a phone already saved instead of adding another', async () => {
    const repo = setup()
    await repo.subscriptions.save({ ...draft, endpoint: createPushRowMock().endpoint })
    expect(repo.all()).toHaveLength(2)
    expect(repo.all()[0]?.keys).toEqual({ p256dh: 'p', auth: 'a' })
  })

  it('only marks a removed phone deleted', async () => {
    const repo = setup()
    await repo.subscriptions.remove(createPushRowMock().endpoint)
    expect(repo.all()[0]).toMatchObject({ isDeleted: true, deletedAt: at })
    expect(await repo.recipients.listFor('u1', 'aligner')).toEqual([])
  })

  it("never removes the other person's phone", async () => {
    const repo = setup()
    await repo.subscriptions.remove('https://b.example/2')
    expect(repo.all()[1]?.isDeleted).toBe(false)
  })

  it("lists one person's live phones for one app", async () => {
    const repo = setup()
    expect((await repo.recipients.listFor('u2', 'aligner')).map((row) => row.id)).toEqual(['sub-2'])
    expect(await repo.recipients.listFor('u2', 'money')).toEqual([])
  })

  it('records a delivery and forgets a phone that is gone', async () => {
    const repo = setup()
    await repo.recipients.markSent('sub-1', at)
    await repo.recipients.markGone('sub-2', at)
    expect(repo.all()[0]?.lastSentAt).toEqual(at)
    expect(repo.all()[1]).toMatchObject({ isDeleted: true, deletedAt: at })
  })
})
