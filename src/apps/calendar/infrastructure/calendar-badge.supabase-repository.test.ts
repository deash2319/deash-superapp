import { describe, expect, it } from 'vitest'
import { createSupabaseBadgeRepository } from './calendar-badge.supabase-repository'
import { argsOf, createCalendarSupabaseFake, eqFilters } from './calendar-supabase.fake'

const badge = { id: 'b1', memberId: 'u1', name: 'deon', colour: '#5B5FEF', position: 1 }
const row = { id: 'b1', member_id: 'u1', name: 'deon', colour: '#5B5FEF', position: 1 }

const setUp = (answer: Parameters<typeof createCalendarSupabaseFake>[0] = {}) => {
  const fake = createCalendarSupabaseFake(answer)
  return {
    ...fake,
    badges: createSupabaseBadgeRepository({ client: fake.client, householdId: 'h1' }),
  }
}

describe('badges in Supabase', () => {
  it('lists the household’s live badges in order', async () => {
    const { badges, queries } = setUp({ 'calendar.badges': { data: [row] } })
    await expect(badges.listLive()).resolves.toEqual([badge])
    expect(eqFilters(queries[0])).toEqual({ household_id: 'h1', is_deleted: false })
    expect(argsOf(queries[0], 'order')).toEqual(['position'])
  })

  // React gives a second identical read in one render the first one's answer, unless it has a
  // signal of its own. A new household's badges are read, set up, then read again.
  it('asks the database every time, so badges just set up are seen', async () => {
    const { badges, queries } = setUp({ 'calendar.badges': { data: [] } })
    await badges.listLive()
    await badges.listLive()
    const signals = queries.map((query) => argsOf(query, 'abortSignal')?.[0])
    expect(signals).toEqual([expect.any(AbortSignal), expect.any(AbortSignal)])
  })

  it('adds a badge for the household', async () => {
    const { badges, queries } = setUp()
    await badges.add(badge)
    expect(argsOf(queries[0], 'insert')).toEqual([{ ...row, household_id: 'h1' }])
  })

  it('lets a badge the other phone just added stand', async () => {
    const { badges } = setUp({ 'calendar.badges': { error: { code: '23505' } } })
    await expect(badges.add(badge)).resolves.toBeUndefined()
  })

  it('saves a badge’s name, colour and position', async () => {
    const { badges, queries } = setUp()
    await badges.update({ ...badge, name: 'd' })
    expect(argsOf(queries[0], 'update')).toEqual([{ name: 'd', colour: '#5B5FEF', position: 1 }])
    expect(eqFilters(queries[0])).toEqual({ id: 'b1', household_id: 'h1', is_deleted: false })
  })

  it('throws on any other failure', async () => {
    const { badges } = setUp({ 'calendar.badges': { error: { message: 'denied' } } })
    await expect(badges.listLive()).rejects.toThrow('list badges')
    await expect(badges.add(badge)).rejects.toThrow('add badge')
    await expect(badges.update(badge)).rejects.toThrow('save badge')
  })
})
