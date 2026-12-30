import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useBodyCheck, type SavedBodyCheck } from './use-body-check.hook'

const TODAY = '2026-12-30'
const SAVED: SavedBodyCheck[] = [
  { day: '2026-12-27', marks: [{ part: 'quads', side: 'both', feeling: 'good_sore' }] },
  { day: '2026-12-22', marks: [] },
]
const setup = (saved = SAVED, save = vi.fn(async () => true)) => ({
  save,
  ...renderHook(
    (props: { saved: SavedBodyCheck[] }) =>
      useBodyCheck({ saved: props.saved, today: TODAY, save }),
    { initialProps: { saved } },
  ),
})

describe('useBodyCheck', () => {
  it('opens today blank, and goes from entry to entry, stopping at today', () => {
    const { result } = setup()
    expect(result.current).toMatchObject({ day: TODAY, isNew: true, isChanged: false, marks: [] })
    expect(result.current.goForward).toBeNull()
    act(() => result.current.goBack?.())
    expect(result.current).toMatchObject({ day: '2026-12-27', isNew: false })
    act(() => result.current.goBack?.())
    expect(result.current.day).toBe('2026-12-22')
    expect(result.current.goBack).toBeNull()
    act(() => result.current.goForward?.())
    act(() => result.current.goForward?.())
    expect(result.current.isToday).toBe(true)
  })

  it('copies the last entry into a blank day without touching it', () => {
    const { result } = setup()
    expect(result.current.copy?.from).toBe('2026-12-27')
    act(() => result.current.copy?.run())
    expect(result.current.marks).toEqual(SAVED[0]?.marks)
    expect(result.current.copy).toBeNull()
    act(() => result.current.mark('quads', 'both', 'too_sore'))
    act(() => result.current.goBack?.())
    expect(result.current.marks).toEqual(SAVED[0]?.marks)
    expect(result.current.isChanged).toBe(false)
  })

  it('keeps marks not saved yet while looking at another day', () => {
    const { result, save } = setup()
    act(() => result.current.mark('chest', 'both', 'unworked'))
    act(() => result.current.goBack?.())
    act(() => result.current.goForward?.())
    expect(result.current.marks).toHaveLength(1)
    act(() => result.current.undo?.())
    expect(result.current.marks).toEqual([])
    expect(save).not.toHaveBeenCalled()
  })

  it('saves the marks with what to do about each hurt, dropping answers no longer needed', async () => {
    const { result, save } = setup()
    act(() => result.current.mark('knee', 'left', 'hurts'))
    act(() => result.current.mark('ankle', 'left', 'hurts'))
    act(() => result.current.choose('knee', 'left', 'avoid'))
    act(() => result.current.choose('ankle', 'left', 'careful'))
    act(() => result.current.mark('ankle', 'left', null))
    expect(result.current.choiceFor('knee', 'left')).toBe('avoid')
    await act(async () => void (await result.current.save()))
    expect(save).toHaveBeenCalledWith(
      TODAY,
      [{ part: 'knee', side: 'left', feeling: 'hurts' }],
      [{ part: 'knee', side: 'left', choice: 'avoid' }],
    )
    expect(result.current.isChanged).toBe(false)
  })

  it('keeps the marks when saving fails', async () => {
    const { result } = setup(
      SAVED,
      vi.fn(async () => false),
    )
    act(() => result.current.mark('chest', 'both', 'good_sore'))
    await act(async () => void (await result.current.save()))
    expect(result.current.marks).toHaveLength(1)
  })

  it('says a saved entry changed only when it differs', () => {
    const { result } = setup()
    act(() => result.current.goBack?.())
    act(() => result.current.mark('quads', 'both', null))
    expect(result.current.isChanged).toBe(true)
    act(() => result.current.mark('quads', 'both', 'good_sore'))
    expect(result.current.isChanged).toBe(false)
  })
})
