import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { FitnessStore } from '../components/fitness-store.component'
import { useFitnessBodyCheck } from './use-fitness-body-check.hook'
import { useFitnessStore } from './use-fitness-store.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

it('saves today with an injury only for what training should work around', async () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FitnessStore start="empty">{children}</FitnessStore>
  )
  const { result } = renderHook(
    () => ({ check: useFitnessBodyCheck(), data: useFitnessStore().data }),
    { wrapper },
  )
  await waitFor(() => expect(result.current).not.toBeNull())
  act(() => result.current.check.mark('knee', 'left', 'hurts'))
  act(() => result.current.check.mark('wrist', 'right', 'hurts'))
  act(() => result.current.check.choose('knee', 'left', 'careful'))
  await act(async () => void (await result.current.check.save()))
  expect(result.current.data.bodyEntries[0]?.marks).toHaveLength(2)
  expect(result.current.data.injuries).toMatchObject([
    { area: 'knee', side: 'left', level: 'careful' },
  ])
  expect(result.current.check).toMatchObject({ isNew: false, isChanged: false })
})
