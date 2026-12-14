import { describe, expect, it, vi } from 'vitest'
import { createMemoryPushRepository } from './push-subscription.memory-repository'
import { notifyUser } from './push-notify-user.use-case'
import type { PushSender } from './push.ports'
import { createPushRowMock } from './push.mocks'

const at = new Date('2026-12-14T10:00:00.000Z')
const message = { title: 'Aligners out 30 min', body: 'Time to put them back in.', url: '/aligner' }

const setup = (send: PushSender) => {
  const repo = createMemoryPushRepository({
    ownerId: 'u1',
    seed: [
      createPushRowMock({ id: 'a' }),
      createPushRowMock({ id: 'b', endpoint: 'https://fcm.googleapis.com/b' }),
      createPushRowMock({ id: 'c', ownerId: 'u2', endpoint: 'https://c.example/c' }),
    ],
  })
  const notify = notifyUser({ recipients: repo.recipients, send, now: () => at })
  return { repo, notify }
}

describe('notifyUser', () => {
  it("sends to each of the person's phones for that app, and nobody else's", async () => {
    const send = vi.fn<PushSender>(async () => 'sent')
    const { repo, notify } = setup(send)
    expect(await notify('u1', 'aligner', message)).toEqual({ sent: 2, gone: 0, failed: 0 })
    expect(send.mock.calls.map(([subscription]) => subscription.id)).toEqual(['a', 'b'])
    expect(repo.all()[0]?.lastSentAt).toEqual(at)
    expect(repo.all()[2]?.lastSentAt).toBeNull()
  })

  it('forgets a phone that turned notifications off and keeps going after a failure', async () => {
    const send = vi.fn<PushSender>(async (subscription) =>
      subscription.id === 'a' ? 'gone' : 'failed',
    )
    const { repo, notify } = setup(send)
    expect(await notify('u1', 'aligner', message)).toEqual({ sent: 0, gone: 1, failed: 1 })
    expect(repo.all()[0]?.isDeleted).toBe(true)
    expect(repo.all()[1]?.isDeleted).toBe(false)
  })

  it('sends nothing when the person has no phones', async () => {
    const send = vi.fn<PushSender>(async () => 'sent')
    const { notify } = setup(send)
    expect(await notify('u3', 'aligner', message)).toEqual({ sent: 0, gone: 0, failed: 0 })
    expect(send).not.toHaveBeenCalled()
  })

  it('refuses a message that links outside the app', async () => {
    const { notify } = setup(vi.fn<PushSender>())
    await expect(
      notify('u1', 'aligner', { ...message, url: 'https://x.example' }),
    ).rejects.toThrow()
  })
})
