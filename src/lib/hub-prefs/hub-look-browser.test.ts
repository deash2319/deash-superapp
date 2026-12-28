import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyLook,
  HUB_LOOK_KEY,
  hubLookBootScript,
  readStoredLook,
  storeLook,
} from './hub-look-browser'
import { DEFAULT_LOOK, type HubLook } from './hub-prefs.entity'

const glassLaptop: HubLook = { ...DEFAULT_LOOK, laptopStyle: 'glass', backdrop: 'forest' }
const root = document.documentElement
const shown = () => [root.getAttribute('data-hub-style'), root.getAttribute('data-hub-backdrop')]

beforeEach(() => {
  localStorage.clear()
  root.removeAttribute('data-hub-style')
  root.removeAttribute('data-hub-backdrop')
})
afterEach(() => vi.unstubAllGlobals())

describe('the browser’s copy', () => {
  it('comes back as it was stored', () => {
    storeLook(localStorage, glassLaptop)
    expect(readStoredLook(localStorage)).toEqual(glassLaptop)
  })

  it('is the default look when missing, damaged or switched off', () => {
    expect(readStoredLook(localStorage)).toEqual(DEFAULT_LOOK)
    localStorage.setItem(HUB_LOOK_KEY, '{oops')
    expect(readStoredLook(localStorage)).toEqual(DEFAULT_LOOK)
    expect(readStoredLook(undefined)).toEqual(DEFAULT_LOOK)
  })
})

describe('applyLook', () => {
  it('shows the style of the screen in use', () => {
    applyLook(root, glassLaptop, true)
    expect(shown()).toEqual(['glass', 'forest'])
    applyLook(root, glassLaptop, false)
    expect(shown()).toEqual(['classic', 'forest'])
  })
})

describe('hubLookBootScript', () => {
  const run = (isLaptop: boolean) => {
    vi.stubGlobal('matchMedia', () => ({ matches: isLaptop }))
    new Function(hubLookBootScript())()
    return shown()
  }

  it('does what applyLook does, before anything is loaded', () => {
    storeLook(localStorage, glassLaptop)
    expect(run(true)).toEqual(['glass', 'forest'])
    expect(run(false)).toEqual(['classic', 'forest'])
  })

  it('is Classic with nothing stored, and never passes on an unknown value', () => {
    expect(run(true)).toEqual(['classic', 'valley'])
    localStorage.setItem(HUB_LOOK_KEY, '{"laptopStyle":"x","backdrop":"\\"><script>"}')
    expect(run(true)).toEqual(['classic', 'valley'])
  })
})
