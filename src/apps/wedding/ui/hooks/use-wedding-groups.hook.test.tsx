import { act, renderHook, waitFor } from '@testing-library/react'
import type { FormEvent, ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { WeddingStore } from '../components/wedding-store.component'
import { useWeddingGroups } from './use-wedding-groups.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const wrapper = ({ children }: { children: ReactNode }) => (
  <WeddingStore start="sample">{children}</WeddingStore>
)
const submit = { preventDefault: () => {} } as FormEvent

it('orders groups by people, then name, and adds one', async () => {
  const { result } = renderHook(() => useWeddingGroups(), { wrapper })
  await waitFor(() => expect(result.current.groups.length).toBeGreaterThan(0))
  expect(result.current.groups.at(-1)?.name).toBe('VIP')

  act(() => result.current.setNewName('Family'))
  await act(async () => result.current.add(submit))
  expect(result.current.addError).toBe('There’s already a group called Family.')

  act(() => result.current.setNewName('Commotion'))
  await act(async () => result.current.add(submit))
  expect(result.current.groups.map((group) => group.name)).toContain('Commotion')
  expect(result.current.newName).toBe('')
})
