import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WidgetPlacement } from '@/lib/hub-widgets/hub-widget.entity'
import { useHubLayout, type SaveHubWidgets } from './use-hub-layout.hook'

const router = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
const toast = vi.hoisted(() => ({ error: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast }))

const one: WidgetPlacement[] = [{ id: 'a.one', size: 'small' }]
const two: WidgetPlacement[] = [...one, { id: 'b.two', size: 'full' }]
const starting = one

const setup = (save: SaveHubWidgets, saved: WidgetPlacement[] | null = null) =>
  renderHook(
    (props: { saved: WidgetPlacement[] | null }) =>
      useHubLayout({ screen: 'laptop', starting, drawnIds: ['a.one'], save, ...props }),
    { initialProps: { saved } },
  )

beforeEach(() => {
  router.refresh.mockClear()
  toast.error.mockClear()
})

describe('useHubLayout', () => {
  it('shows the starting page until the person has their own', async () => {
    const save = vi.fn<SaveHubWidgets>().mockResolvedValue({ ok: true, value: null })
    const { result } = setup(save)
    expect(result.current).toMatchObject({ list: starting, isOwn: false })
    await act(() => result.current.change([]))
    expect(result.current).toMatchObject({ list: [], isOwn: true })
    expect(save).toHaveBeenCalledWith('laptop', [])
  })

  it('asks the server to draw a widget it has not drawn yet', async () => {
    const save = vi.fn<SaveHubWidgets>().mockResolvedValue({ ok: true, value: null })
    const { result } = setup(save)
    await act(() => result.current.change(one))
    expect(router.refresh).not.toHaveBeenCalled()
    await act(() => result.current.change(two))
    expect(router.refresh).toHaveBeenCalledOnce()
  })

  it('saves one at a time and only the newest of those waiting', async () => {
    const answers: ((value: { ok: true; value: null }) => void)[] = []
    const save = vi.fn<SaveHubWidgets>(() => new Promise((resolve) => answers.push(resolve)))
    const { result } = setup(save)
    act(() => {
      void result.current.change(one)
      void result.current.change(two)
      void result.current.change([])
    })
    expect(save).toHaveBeenCalledTimes(1)
    await act(async () => answers[0]?.({ ok: true, value: null }))
    await act(async () => answers[1]?.({ ok: true, value: null }))
    expect(save.mock.calls.map(([, list]) => list)).toEqual([one, []])
  })

  it('keeps the page as it is when saving failed, and tries again when asked', async () => {
    const save = vi
      .fn<SaveHubWidgets>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ ok: true, value: null })
    const { result } = setup(save)
    await act(() => result.current.change([]))
    expect(result.current.list).toEqual([])
    const [message, options] = toast.error.mock.calls[0] ?? []
    expect(message).toContain("Couldn't save")
    act(() => options.action.onClick())
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(save).toHaveBeenLastCalledWith('laptop', [])
  })

  it('takes an arrangement made on another device', () => {
    const { result, rerender } = setup(vi.fn<SaveHubWidgets>(), one)
    rerender({ saved: two })
    expect(result.current.list).toEqual(two)
  })
})
