import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useOneAtATime } from './use-one-at-a-time.hook'

describe('useOneAtATime', () => {
  it('runs one save at a time, and is busy until it is done', async () => {
    const { result } = renderHook(() => useOneAtATime())
    let finish: (value: string) => void = () => {}
    const save = vi.fn(() => new Promise<string>((resolve) => (finish = resolve)))
    let first: Promise<string | undefined> = Promise.resolve('')
    let second: Promise<string | undefined> = Promise.resolve('')
    act(() => {
      // Both taps land before the screen is drawn again.
      first = result.current.once(save)
      second = result.current.once(save)
    })
    expect(result.current.isBusy).toBe(true)
    expect(save).toHaveBeenCalledTimes(1)
    await expect(second).resolves.toBeUndefined()
    await act(async () => finish('saved'))
    await expect(first).resolves.toBe('saved')
    expect(result.current.isBusy).toBe(false)
  })

  it('can save again afterwards, also after a failure', async () => {
    const { result } = renderHook(() => useOneAtATime())
    await act(() =>
      expect(result.current.once(() => Promise.reject(new Error('offline')))).rejects.toThrow(
        'offline',
      ),
    )
    expect(result.current.isBusy).toBe(false)
    let again: number | undefined
    await act(async () => {
      again = await result.current.once(async () => 2)
    })
    expect(again).toBe(2)
  })
})
