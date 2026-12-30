import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { FitnessStore } from '../components/fitness-store.component'
import type { FitnessCoach } from '../../server/fitness.container'
import { useCoachEstimate } from './use-fitness-coach-estimate.hook'

it('asks the coach for one workout and keeps the reason until cleared', async () => {
  const coach: FitnessCoach = {
    draftRoutine: vi.fn(),
    planToday: vi.fn(),
    formTips: vi.fn(),
    estimateCalories: vi.fn(async () => ({
      ok: true as const,
      value: { kcal: 180, note: 'An easy pace.' },
    })),
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FitnessStore start="sample" coach={coach}>
      {children}
    </FitnessStore>
  )
  const { result } = renderHook(() => useCoachEstimate(), { wrapper })
  await waitFor(() => expect(result.current).not.toBeNull())
  await act(() => result.current.estimate('run-1'))
  expect(result.current).toMatchObject({ note: 'An easy pace.', isEstimating: false })
  act(() => result.current.clear())
  expect(result.current.note).toBe('')
})
