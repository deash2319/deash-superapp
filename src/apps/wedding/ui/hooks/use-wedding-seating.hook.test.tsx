import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { WeddingStore } from '../components/wedding-store.component'
import { useWeddingSeating } from './use-wedding-seating.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const wrapper = ({ children }: { children: ReactNode }) => (
  <WeddingStore start="sample">{children}</WeddingStore>
)

it('counts, lists who is not seated, and seats a guest', async () => {
  const { result } = renderHook(() => useWeddingSeating(), { wrapper })
  await waitFor(() => expect(result.current.unseated.length).toBe(5))
  const kai = result.current.unseated.find((guest) => guest.name === 'Kai')!
  act(() => result.current.setSeating(kai))
  expect(result.current.seating?.name).toBe('Kai')

  let seated = false
  await act(async () => {
    seated = await result.current.seat(kai, 'table-3', 'Table 3')
  })
  expect(seated).toBe(true)
  expect(result.current.unseated.map((guest) => guest.name)).not.toContain('Kai')
})
