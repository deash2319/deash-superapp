import { expect, it, vi } from 'vitest'
import { answerFriend } from '@/apps/friend-card'
import { GET, POST } from './route'

vi.mock('@/apps/friend-card', () => ({ answerFriend: vi.fn(async () => new Response('card')) }))

it('leaves every request to the friend card', async () => {
  const ask = new Request('https://hub.example.com/api/friends')
  const connect = new Request(ask, { method: 'POST' })
  expect(await (await GET(ask)).text()).toBe('card')
  await POST(connect)
  expect(vi.mocked(answerFriend).mock.calls).toEqual([[ask], [connect]])
})
