import { isValidElement, type ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { HubLookKeeper } from './hub-look-keeper'
import { DEFAULT_LOOK } from './hub-prefs.entity'
import { SavedHubLook } from './saved-hub-look'

const queries = vi.hoisted(() => ({ getHubPrefs: vi.fn() }))
vi.mock('./hub-prefs.queries', () => queries)

type Reader = ReactElement<unknown, () => Promise<ReactElement<{ saved: unknown }>>>

// A server component: it is called, not rendered, since only the server can wait for it.
const read = async () => {
  const { children } = (SavedHubLook() as ReactElement<{ children: Reader }>).props
  return children.type()
}

describe('SavedHubLook', () => {
  it('hands the saved look to the keeper', async () => {
    const look = { ...DEFAULT_LOOK, laptopStyle: 'glass' as const }
    queries.getHubPrefs.mockResolvedValue({ look })
    const keeper = await read()
    expect(isValidElement(keeper) && keeper.type).toBe(HubLookKeeper)
    expect(keeper.props.saved).toEqual(look)
  })

  it('keeps this browser’s copy when nothing was read', async () => {
    queries.getHubPrefs.mockResolvedValue(null)
    expect((await read()).props.saved).toBeNull()
  })
})
