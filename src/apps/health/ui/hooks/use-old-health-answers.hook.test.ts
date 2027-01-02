import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { ledgerOf } from '../../domain/health-log.entity'
import type { SaveDayAnswer } from '../../domain/health-start.entity'
import { TEST_TODAY, testLog } from '../health-test-start'
import { useOldHealthAnswers } from './use-old-health-answers.hook'

const KEY = 'health:day-answers'
const own = ledgerOf(testLog('You', 40, { '2026-12-22': 700, '2026-12-23': null }), TEST_TODAY)
beforeEach(() => localStorage.clear())

it('moves answers kept in this browser to where they are saved now, once', async () => {
  localStorage.setItem(
    KEY,
    '{"2026-12-22":"all","2026-12-23":"out","2026-12-24":"out","2026-12-25":"maybe"}',
  )
  const answer = vi.fn<SaveDayAnswer>(async () => true)
  const view = renderHook(() => useOldHealthAnswers(own, answer))
  // Not the 24th, which counts and so has nothing to answer, nor what makes no sense.
  expect(answer.mock.calls).toEqual([
    ['2026-12-22', 'all'],
    ['2026-12-23', 'out'],
  ])
  await vi.waitFor(() => expect(localStorage.getItem(KEY)).toBeNull())
  view.rerender()
  expect(answer).toHaveBeenCalledTimes(2)
})

it('keeps them for next time when one could not be saved, and lives with nonsense', async () => {
  const answer = vi.fn<SaveDayAnswer>(async () => false)
  localStorage.setItem(KEY, '{"2026-12-22":"all"}')
  renderHook(() => useOldHealthAnswers(own, answer))
  await Promise.resolve()
  expect(localStorage.getItem(KEY)).not.toBeNull()
  localStorage.setItem(KEY, 'not json')
  renderHook(() => useOldHealthAnswers(own, answer))
  expect(answer).toHaveBeenCalledTimes(1)
})
