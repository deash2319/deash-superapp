import { describe, expect, it, vi } from 'vitest'
import { freshTokenFetch } from './fresh-token-fetch'

const URL = 'https://example.supabase.co/rest/v1/household_members?select=household_id'

const tooNew = () =>
  new Response(
    JSON.stringify({
      code: 'PGRST303',
      details: null,
      hint: null,
      message: 'JWT issued at future',
    }),
    { status: 401, headers: { 'content-type': 'application/json' } },
  )

const ok = () => new Response(JSON.stringify([{ household_id: 'h' }]), { status: 200 })

const noWait = async () => {}

describe('freshTokenFetch', () => {
  it('passes a normal answer straight through, with one call', async () => {
    const fetcher = vi.fn().mockResolvedValue(ok())
    const response = await freshTokenFetch(fetcher, noWait)(URL, { method: 'GET' })
    expect(response.status).toBe(200)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('waits and asks once more when the database calls a just-renewed sign-in too new', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(tooNew()).mockResolvedValueOnce(ok())
    const wait = vi.fn(noWait)
    const response = await freshTokenFetch(fetcher, wait)(URL, { method: 'GET' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([{ household_id: 'h' }])
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenLastCalledWith(URL, { method: 'GET' })
    expect(wait).toHaveBeenCalledTimes(1)
  })

  it('sends a write again with the same body', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(tooNew()).mockResolvedValueOnce(ok())
    const init = { method: 'POST', body: JSON.stringify({ tray: 3 }) }
    await freshTokenFetch(fetcher, noWait)(URL, init)
    expect(fetcher).toHaveBeenNthCalledWith(2, URL, init)
  })

  it('asks only once more, and returns the second refusal as it came', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(tooNew()).mockResolvedValueOnce(tooNew())
    const response = await freshTokenFetch(fetcher, noWait)(URL, { method: 'GET' })
    expect(response.status).toBe(401)
    expect((await response.json()).message).toBe('JWT issued at future')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('does not ask again for any other refusal, and leaves its body readable', async () => {
    const expired = new Response(JSON.stringify({ code: 'PGRST303', message: 'JWT expired' }), {
      status: 401,
    })
    const fetcher = vi.fn().mockResolvedValue(expired)
    const response = await freshTokenFetch(fetcher, noWait)(URL, { method: 'GET' })
    expect(response.status).toBe(401)
    expect((await response.json()).message).toBe('JWT expired')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('does not ask again when a refusal has no readable body', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('not json', { status: 401 }))
    const response = await freshTokenFetch(fetcher, noWait)(URL, { method: 'GET' })
    expect(response.status).toBe(401)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('waits about a second by default before asking again', async () => {
    vi.useFakeTimers()
    try {
      const fetcher = vi.fn().mockResolvedValueOnce(tooNew()).mockResolvedValueOnce(ok())
      const pending = freshTokenFetch(fetcher)(URL, { method: 'GET' })
      await vi.advanceTimersByTimeAsync(999)
      expect(fetcher).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      expect((await pending).status).toBe(200)
      expect(fetcher).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
