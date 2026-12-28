import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { storeLook } from '@/lib/hub-prefs/hub-look-browser'
import { DEFAULT_LOOK } from '@/lib/hub-prefs/hub-prefs.entity'
import { resetHubLook } from '@/lib/hub-prefs/use-hub-look.hook'
import { HubBackdrop } from './hub-backdrop.component'

const effect = () => {
  const { container } = render(<HubBackdrop />)
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  return container.querySelector('canvas')?.getAttribute('data-effect')
}

beforeEach(() => {
  localStorage.clear()
  resetHubLook()
  stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

describe('HubBackdrop', () => {
  it('lets nothing fall in Classic', () => {
    expect(effect()).toBe('none')
  })

  it('lets fall what suits the backdrop in Glass', () => {
    storeLook(localStorage, { ...DEFAULT_LOOK, laptopStyle: 'glass', backdrop: 'city' })
    expect(effect()).toBe('rain')
  })
})
