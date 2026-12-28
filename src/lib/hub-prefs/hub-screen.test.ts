import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getHubScreen } from './hub-screen'
import {
  customHomeKey,
  HUB_SCREEN_COOKIE,
  hubScreenBootScript,
  markCustomHome,
  storeHubScreen,
} from './hub-screen-browser'

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }))
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (jar.value ? { value: jar.value } : undefined) }),
}))

const homeMark = () => document.documentElement.getAttribute('data-hub-home')

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-hub-home')
  document.cookie = `${HUB_SCREEN_COOKIE}=; max-age=0`
})
afterEach(() => vi.unstubAllGlobals())

describe('getHubScreen', () => {
  it('reads the cookie, and is a phone when it says nothing known', async () => {
    jar.value = 'laptop'
    expect(await getHubScreen()).toBe('laptop')
    jar.value = 'watch'
    expect(await getHubScreen()).toBe('phone')
    jar.value = undefined
    expect(await getHubScreen()).toBe('phone')
  })
})

describe('storeHubScreen', () => {
  it('writes the cookie the server reads', () => {
    storeHubScreen('laptop')
    expect(document.cookie).toContain('hub-screen=laptop')
  })
})

describe('markCustomHome', () => {
  it('remembers one screen’s own arrangement, and forgets it again', () => {
    markCustomHome('laptop', true)
    expect(homeMark()).toBe('custom')
    expect(localStorage.getItem(customHomeKey('laptop'))).toBe('1')
    markCustomHome('laptop', false)
    expect(homeMark()).toBeNull()
    expect(localStorage.getItem(customHomeKey('laptop'))).toBeNull()
  })
})

describe('hubScreenBootScript', () => {
  const run = (isLaptop: boolean) => {
    vi.stubGlobal('matchMedia', () => ({ matches: isLaptop }))
    new Function(hubScreenBootScript())()
  }

  it('saves the screen, and marks a home arranged on this one', () => {
    localStorage.setItem(customHomeKey('laptop'), '1')
    run(false)
    expect(document.cookie).toContain('hub-screen=phone')
    expect(homeMark()).toBeNull()
    run(true)
    expect(document.cookie).toContain('hub-screen=laptop')
    expect(homeMark()).toBe('custom')
  })
})
