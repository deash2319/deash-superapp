import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseGuestPageRepository } from './wedding-guest-page.supabase-repository'

type Reply = { data: unknown; error: { message: string; code?: string } | null }

/** Records each function call and answers with the next reply. */
const fakeSupabase = (...replies: Reply[]) => {
  const calls: { schema: string; name: string; args: unknown }[] = []
  const client = {
    schema: (schema: string) => ({
      rpc: async (name: string, args: unknown) => {
        calls.push({ schema, name, args })
        return replies.shift() ?? { data: null, error: null }
      },
    }),
  }
  return { repo: createSupabaseGuestPageRepository(client as unknown as SupabaseClient), calls }
}

const PAGE = {
  me: {
    id: 'g1',
    name: 'Ben',
    greeting: null,
    howWeKnow: null,
    lastVisitAt: null,
    lastAnswers: [],
  },
  group: [],
  songs: [],
  sections: [],
  story: [],
  wedding: null,
}

describe('Supabase guest page', () => {
  it('opens a code through wedding_public.open_session', async () => {
    const { repo, calls } = fakeSupabase(
      { data: 'token', error: null },
      { data: null, error: null },
    )
    expect(await repo.open('Tan1234', 'hash')).toEqual({ ok: true, value: 'token' })
    expect(calls[0]).toEqual({
      schema: 'wedding_public',
      name: 'open_session',
      args: { p_code: 'Tan1234', p_client_hash: 'hash' },
    })
    expect(await repo.open('nope', 'hash')).toEqual({ ok: false, error: 'wrong-code' })
  })

  it('turns the database error keys into results', async () => {
    const { repo } = fakeSupabase(
      { data: null, error: { message: 'rate-limited', code: 'P0001' } },
      { data: null, error: { message: 'rsvp-closed', code: 'P0001' } },
    )
    expect(await repo.open('x', 'hash')).toEqual({ ok: false, error: 'rate-limited' })
    expect(await repo.saveRsvp('t', 'g1', 'dinner', 'yes', null)).toEqual({
      ok: false,
      error: 'rsvp-closed',
    })
  })

  it('names the event it answers', async () => {
    const { repo, calls } = fakeSupabase({ data: null, error: null })
    await repo.saveRsvp('t', 'g1', 'church', 'maybe', '2027-06-01')
    expect(calls[0]?.args).toEqual({
      p_token: 't',
      p_guest_id: 'g1',
      p_event: 'church',
      p_rsvp: 'maybe',
      p_check_back_on: '2027-06-01',
    })
  })

  it('throws on errors the page cannot explain', async () => {
    const { repo } = fakeSupabase({ data: null, error: { message: 'boom', code: '500' } })
    await expect(repo.saveRsvp('t', 'g1', 'church', 'yes', null)).rejects.toThrow('boom')
  })

  it('reads the page, or null for a bad token', async () => {
    const { repo } = fakeSupabase({ data: PAGE, error: null }, { data: null, error: null })
    expect((await repo.page('t'))?.me.name).toBe('Ben')
    expect(await repo.page('bad')).toBeNull()
  })
})
