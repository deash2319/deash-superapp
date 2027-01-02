import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { testBill } from '../../domain/money-shared-expense.fixture'
import { useMoneySortingReads } from './use-money-sorting-reads.hook'

const waiting = testBill('Ramen', { isToSort: true })
const filed = testBill('Ramen', { categoryId: 'food', sortedBy: 'auto' })

const setup = (bills = [waiting]) => {
  const refresh = vi.fn(async () => true)
  const hook = renderHook((props) => useMoneySortingReads(props.bills, refresh), {
    initialProps: { bills },
  })
  return { refresh, hook }
}
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const comeBack = () => act(() => void document.dispatchEvent(new Event('visibilitychange')))

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('useMoneySortingReads', () => {
  it('reads again a few seconds after a bill without a category', async () => {
    const { refresh } = setup()
    await pass(2_900)
    expect(refresh).not.toHaveBeenCalled()
    await pass(200)
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('stops as soon as it has one', async () => {
    const { refresh, hook } = setup()
    await pass(3_000)
    hook.rerender({ bills: [filed] })
    await pass(60_000)
    comeBack()
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('gives up after a while, and looks again when you come back', async () => {
    const { refresh } = setup()
    await pass(600_000)
    expect(refresh).toHaveBeenCalledTimes(4)
    comeBack()
    expect(refresh).toHaveBeenCalledTimes(5)
  })

  it('reads nothing for a bill that is left for you, or once the screen is gone', async () => {
    const left = setup([filed, testBill('Thing')])
    const gone = setup()
    gone.hook.unmount()
    await pass(60_000)
    comeBack()
    expect(left.refresh).not.toHaveBeenCalled()
    expect(gone.refresh).not.toHaveBeenCalled()
  })
})
