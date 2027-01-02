import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HubContextProvider } from '@/lib/hub-context/hub-context.provider'
import type { HubContext } from '@/lib/hub-context/hub-context.entity'
import { toast } from '@/lib/ui/toast'
import { useMoneyColours, useMoneyColoursState, type SaveAccents } from './use-money-colours.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const hub = (userId: string, money?: unknown): HubContext => ({
  userId,
  householdId: 'h1',
  members: [],
  themes: {},
  accents: { money },
})

const renderColours = (
  context: HubContext | null,
  save: SaveAccents = async () => ({ ok: true, value: null }),
) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <HubContextProvider value={context}>{children}</HubContextProvider>
  )
  return renderHook(() => useMoneyColoursState(save), { wrapper })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('useMoneyColoursState', () => {
  it('starts from what was read on the server', () => {
    expect(renderColours(hub('a', { mine: 'green' })).result.current.accents).toEqual({
      mine: 'green',
    })
    expect(renderColours(null).result.current.accents).toEqual({})
  })

  it('shows a pick at once, saves it, and keeps it when Money opens again on an older read', async () => {
    const save = vi.fn<SaveAccents>(async () => ({ ok: true, value: null }))
    const { result, unmount } = renderColours(hub('b'), save)
    act(() => result.current.choose({ record: 'rust' }))
    expect(result.current.accents).toEqual({ record: 'rust' })
    await waitFor(() => expect(save).toHaveBeenCalledExactlyOnceWith({ record: 'rust' }))
    unmount()
    expect(renderColours(hub('b')).result.current.accents).toEqual({ record: 'rust' })
    // Someone else signing in on this phone has their own.
    expect(renderColours(hub('c', { mine: 'sky' })).result.current.accents).toEqual({ mine: 'sky' })
  })

  it('goes back and says so when it was not saved', async () => {
    const { result } = renderColours(hub('d', { mine: 'sky' }), async () => {
      throw new TypeError('Failed to fetch')
    })
    act(() => result.current.choose({ mine: 'rust' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce())
    expect(result.current.accents).toEqual({ mine: 'sky' })
  })

  it('a failed save never takes back a newer pick', async () => {
    let fail: (why: unknown) => void = () => {}
    const save = vi
      .fn<SaveAccents>()
      .mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)))
      .mockResolvedValue({ ok: true, value: null })
    const { result } = renderColours(hub('e'), save)
    act(() => result.current.choose({ mine: 'rust' }))
    act(() => result.current.choose({ mine: 'sky' }))
    await act(async () => fail(new Error('down')))
    expect(result.current.accents).toEqual({ mine: 'sky' })
  })
})

describe('useMoneyColours', () => {
  it('only works inside Money', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useMoneyColours())).toThrow('MoneyColours')
  })
})
