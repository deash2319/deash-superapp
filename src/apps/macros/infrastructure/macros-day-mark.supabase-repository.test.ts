import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import {
  createSupabaseDayMarkRepository,
  MARKS_PAGE_SIZE,
} from './macros-day-mark.supabase-repository'

const METHODS = ['select', 'eq', 'is', 'gte', 'order', 'range', 'update', 'insert', 'in'] as const

/** Records every step of each query, and answers the queries in order. */
const setup = (...replies: { data?: unknown; error?: { message: string } }[]) => {
  const calls: [string, ...unknown[]][][] = []
  const from = vi.fn(() => {
    const steps: [string, ...unknown[]][] = []
    calls.push(steps)
    const query: Record<string, unknown> = {
      then: (resolve: (reply: unknown) => unknown) =>
        resolve({ data: null, error: null, ...replies.shift() }),
    }
    for (const method of METHODS) {
      query[method] = (...args: unknown[]) => {
        steps.push([method, ...args])
        return query
      }
    }
    return query
  })
  const client = { schema: () => ({ from }) } as unknown as SupabaseClient
  const marks = createSupabaseDayMarkRepository({ client, householdId: 'h1', userId: 'p1' })
  return { marks, calls, from }
}
const row = { id: 'm1', person_id: 'p1', marked_on: '2026-12-28', said: 'skipped', meal: 'lunch' }

it('reads every page of a person’s live marks', async () => {
  const { marks, calls, from } = setup({ data: Array(MARKS_PAGE_SIZE).fill(row) }, { data: [row] })
  const found = await marks.listForPerson('p1', '2026-12-01')
  expect(found).toHaveLength(MARKS_PAGE_SIZE + 1)
  expect(found[0]).toEqual({ personId: 'p1', day: '2026-12-28', said: 'skipped', meal: 'lunch' })
  expect(from).toHaveBeenCalledWith('day_marks')
  expect(calls[0]).toContainEqual(['eq', 'is_deleted', false])
  expect(calls[0]).toContainEqual(['gte', 'marked_on', '2026-12-01'])
  expect(calls[1]).toContainEqual(['range', MARKS_PAGE_SIZE, 2 * MARKS_PAGE_SIZE - 1])
})

it('soft deletes the mark it replaces, then adds the new one', async () => {
  const { marks, calls } = setup({ data: [{ id: 'old' }] })
  await marks.set({ personId: 'p1', day: '2026-12-28', said: 'out', meal: null })
  expect(calls[0]?.[0]).toEqual([
    'update',
    expect.objectContaining({ is_deleted: true, deleted_by: 'p1' }),
  ])
  expect(calls[0]).toContainEqual(['is', 'meal', null])
  expect(calls[1]?.[0]).toEqual([
    'insert',
    { household_id: 'h1', person_id: 'p1', marked_on: '2026-12-28', said: 'out', meal: null },
  ])
})

it('puts the old mark back when the new one cannot be saved', async () => {
  const { marks, calls } = setup({ data: [{ id: 'old' }] }, { error: { message: 'no' } })
  await expect(
    marks.set({ personId: 'p1', day: '2026-12-28', said: 'out', meal: null }),
  ).rejects.toThrow('no')
  expect(calls[2]).toEqual([
    ['update', { is_deleted: false, deleted_at: null, deleted_by: null }],
    ['in', 'id', ['old']],
  ])
})

it('takes a skipped meal back, and nothing else of the day', async () => {
  const { marks, calls } = setup({ data: [{ id: 'old' }] })
  await marks.clear('p1', '2026-12-28', 'lunch')
  expect(calls).toHaveLength(1)
  expect(calls[0]).toContainEqual(['eq', 'meal', 'lunch'])
})
