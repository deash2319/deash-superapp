import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMoneyTimeZone } from './use-money-time-zone.hook'

beforeEach(() => localStorage.clear())

describe('useMoneyTimeZone', () => {
  it("saves the phone's time zone once, and again after a move", async () => {
    const save = vi.fn(async () => ({ ok: true as const, value: null }))
    const { rerender } = renderHook(({ zone }) => useMoneyTimeZone('me', save, zone), {
      initialProps: { zone: () => 'Asia/Singapore' },
    })
    await waitFor(() => expect(localStorage.getItem('money:time-zone:me')).toBe('Asia/Singapore'))
    rerender({ zone: () => 'Asia/Singapore' })
    expect(save).toHaveBeenCalledTimes(1)
    rerender({ zone: () => 'Europe/London' })
    await waitFor(() => expect(save).toHaveBeenLastCalledWith('Europe/London'))
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('tries again next time when the save fails', async () => {
    const save = vi.fn(async () => ({ ok: false as const, error: 'signed-out' as const }))
    renderHook(() => useMoneyTimeZone('me', save, () => 'Asia/Singapore'))
    await waitFor(() => expect(save).toHaveBeenCalled())
    expect(localStorage.getItem('money:time-zone:me')).toBeNull()
  })

  it('saves nothing on sample data', () => {
    renderHook(() => useMoneyTimeZone('me', undefined, () => 'Asia/Singapore'))
    expect(localStorage.getItem('money:time-zone:me')).toBeNull()
  })
})
