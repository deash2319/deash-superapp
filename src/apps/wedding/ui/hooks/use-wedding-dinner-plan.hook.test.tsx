import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { WeddingStore } from '../components/wedding-store.component'
import { movedText, useWeddingDinnerPlan } from './use-wedding-dinner-plan.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2030, 0, 15, 9))
})
afterAll(() => vi.useRealTimers())

const wrapper = ({ children }: { children: ReactNode }) => (
  <WeddingStore start="sample">{children}</WeddingStore>
)

const renderPlan = async () => {
  const hook = renderHook(() => useWeddingDinnerPlan(), { wrapper })
  await waitFor(() => expect(hook.result.current.people.length).toBeGreaterThan(0))
  return hook
}

it('words a move', () => {
  expect(movedText(['Ana'], 'in')).toBe('Moved Ana to Dinner')
  expect(movedText(['Ana', 'Ben'], 'maybe')).toBe('Moved 2 people to Waitlist')
})

it('counts everyone and lists the waitlist', async () => {
  const { result } = await renderPlan()
  expect(result.current.people).toHaveLength(22)
  expect(result.current.counts.headcount).toBe(16)
  expect(result.current.waitlist.map((guest) => guest.name)).toEqual(['Hannah', 'Grace', 'Joel'])
})

it('filters, and shows a move before the save comes back', async () => {
  const { result } = await renderPlan()
  act(() => result.current.setFilter({ plan: 'maybe' }))
  expect(result.current.shown).toHaveLength(3)

  const kai = result.current.people.find((guest) => guest.name === 'Kai')!
  act(() => void result.current.move([kai], 'maybe', false))
  expect(result.current.shown).toHaveLength(4)
  await waitFor(() => expect(result.current.counts.maybe).toBe(4))
})

it('keeps a selection until it is cleared', async () => {
  const { result } = await renderPlan()
  const [first] = result.current.people
  act(() => result.current.toggleSelected(first!.id))
  expect(result.current.selected.has(first!.id)).toBe(true)
  act(() => result.current.stopSelecting())
  expect(result.current.selected.size).toBe(0)
})
