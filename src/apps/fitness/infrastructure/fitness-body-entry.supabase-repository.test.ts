import { expect, it, vi } from 'vitest'
import { createSupabaseBodyEntries } from './fitness-body-entry.supabase-repository'
import type { FitnessSupabase } from './fitness-rows.supabase-repository'

const setup = (answer: { data?: unknown; error?: { message: string } | null }) => {
  const result = { data: null, error: null, ...answer }
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    order: vi.fn(() => query),
    range: vi.fn(async () => result),
  }
  const rpc = vi.fn(async () => result)
  const client = { schema: () => ({ from: () => query, rpc }) } as unknown as FitnessSupabase
  return {
    query,
    rpc,
    entries: createSupabaseBodyEntries(client, { householdId: 'h1', userId: 'p1' }),
  }
}

it('lists only my entries, without feelings that were cleared', async () => {
  const feeling = { part: 'quads', side: 'both', feeling: 'good_sore', is_deleted: false }
  const { entries, query } = setup({
    data: [
      {
        id: 'e1',
        owner_id: 'p1',
        felt_on: '2026-12-30',
        body_feelings: [feeling, { ...feeling, part: 'chest', is_deleted: true }],
      },
    ],
  })
  expect(await entries.list()).toEqual([
    {
      id: 'e1',
      personId: 'p1',
      feltOn: '2026-12-30',
      marks: [{ part: 'quads', side: 'both', feeling: 'good_sore' }],
    },
  ])
  expect(query.eq).toHaveBeenCalledWith('owner_id', 'p1')
})

it('saves a day in one call, and says so when it fails', async () => {
  const entry = { id: 'e1', personId: 'p1', feltOn: '2026-12-30', marks: [] }
  const { entries, rpc } = setup({})
  await entries.save(entry, [
    {
      id: 'i1',
      personId: 'p1',
      area: 'knee',
      side: 'left',
      level: 'avoid',
      note: '',
      startedOn: '2026-12-30',
      healedOn: null,
    },
  ])
  expect(rpc).toHaveBeenCalledWith('save_body_entry', {
    p_household_id: 'h1',
    p_felt_on: '2026-12-30',
    p_feelings: [],
    p_injuries: [{ area: 'knee', side: 'left', level: 'avoid' }],
  })
  await expect(setup({ error: { message: 'no' } }).entries.save(entry)).rejects.toThrow(/save.*no/)
})
