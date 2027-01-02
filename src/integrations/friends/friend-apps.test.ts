// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { friendApps } from './friend-apps'

const URL = 'https://ant.example.com/api/friends'
const answer = (response: Response) => vi.spyOn(globalThis, 'fetch').mockResolvedValue(response)
afterEach(() => vi.restoreAllMocks())

it('asks with the key, without following redirects or waiting for ever', async () => {
  const fetched = answer(Response.json({ fc: 1 }))
  expect(await friendApps.get(URL, 'key')).toEqual({ status: 200, data: { fc: 1 } })
  expect(fetched).toHaveBeenCalledWith(
    URL,
    expect.objectContaining({
      redirect: 'manual',
      cache: 'no-store',
      headers: { authorization: 'Bearer key' },
      signal: expect.any(AbortSignal),
    }),
  )
})

it('sends a message, with a key only when there is one', async () => {
  const fetched = answer(Response.json({ fc: 1 }))
  await friendApps.post(URL, { do: 'connect' })
  expect(fetched).toHaveBeenCalledWith(
    URL,
    expect.objectContaining({
      method: 'POST',
      body: '{"do":"connect"}',
      headers: { 'content-type': 'application/json' },
    }),
  )
})

it('gives only the status of anything but a 200', async () => {
  answer(Response.json({ secret: 1 }, { status: 410 }))
  expect(await friendApps.get(URL, 'key')).toEqual({ status: 410 })
})

it('throws for an answer that is not small JSON', async () => {
  answer(new Response('<html>', { headers: { 'content-type': 'text/html' } }))
  await expect(friendApps.get(URL, 'key')).rejects.toThrow('not json')
})
