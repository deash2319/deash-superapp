import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HubContextProvider } from '@/lib/hub-context/hub-context.provider'
import type { HubContext } from '@/lib/hub-context/hub-context.entity'
import { toast } from '@/lib/ui/toast'
import { withAccents, type Accents } from '../../domain/money-accent.entity'
import { useMoneyColours, useMoneyColoursState, type SaveAccents } from './use-money-colours.hook'

vi.mock('@/lib/ui/toast', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const hub = (userId: string, money?: unknown): HubContext => ({
  userId,
  householdId: 'h1',
  members: [],
  themes: {},
  accents: { money },
})

/** A server that has these picks, and keeps the changes. */
const serverWith = (start: Accents) => {
  let stored = start
  return vi.fn<SaveAccents>(async (changes) => {
    stored = withAccents(stored, changes)
    return { ok: true, value: stored }
  })
}
const down: SaveAccents = async () => {
  throw new TypeError('Failed to fetch')
}

const renderColours = (context: HubContext | null, save: SaveAccents = serverWith({})) => {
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
    const save = serverWith({})
    const { result, unmount } = renderColours(hub('b'), save)
    act(() => result.current.choose({ record: 'rust' }))
    expect(result.current.accents).toEqual({ record: 'rust' })
    await waitFor(() => expect(save).toHaveBeenCalledExactlyOnceWith({ record: 'rust' }))
    unmount()
    expect(renderColours(hub('b')).result.current.accents).toEqual({ record: 'rust' })
    // Someone else signing in on this phone has their own.
    expect(renderColours(hub('c', { mine: 'sky' })).result.current.accents).toEqual({ mine: 'sky' })
  })

  it('sends only what changed, and shows what another device changed too', async () => {
    const save = serverWith({ mine: 'green' })
    const { result } = renderColours(hub('f'), save)
    act(() => result.current.choose({ cards: 'sky' }))
    await waitFor(() => expect(result.current.accents).toEqual({ mine: 'green', cards: 'sky' }))
    expect(save).toHaveBeenCalledExactlyOnceWith({ cards: 'sky' })
  })

  it('goes back to what is saved and says so when a pick was not', async () => {
    const save = vi.fn<SaveAccents>(down)
    const { result } = renderColours(hub('d', { mine: 'green' }), save)
    act(() => result.current.choose({ mine: 'rust' }))
    act(() => result.current.choose({ mine: 'sky' }))
    expect(result.current.accents).toEqual({ mine: 'sky' })
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce())
    expect(result.current.accents).toEqual({ mine: 'green' })

    save.mockImplementation(serverWith({ mine: 'green' }))
    act(() => result.current.choose({ mine: 'rust' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(3))
    await act(async () => {})
    save.mockImplementation(down)
    act(() => result.current.choose({ mine: 'green' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2))
    expect(result.current.accents).toEqual({ mine: 'rust' })
  })

  it('a failed save never takes back a newer pick', async () => {
    let fail: (why: unknown) => void = () => {}
    const save = serverWith({}).mockImplementationOnce(
      () => new Promise((_, reject) => (fail = reject)),
    )
    const { result } = renderColours(hub('e'), save)
    act(() => result.current.choose({ mine: 'rust' }))
    act(() => result.current.choose({ mine: 'sky' }))
    await act(async () => fail(new Error('down')))
    expect(result.current.accents).toEqual({ mine: 'sky' })
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe('useMoneyColours', () => {
  it('only works inside Money', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useMoneyColours())).toThrow('MoneyColours')
  })
})
