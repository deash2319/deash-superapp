import { render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { stubDesktopWindow } from '../../../../../test/desktop-window'
import { DEFAULT_LOOK } from '@/lib/hub-prefs/hub-prefs.entity'
import { resetHubLook } from '@/lib/hub-prefs/use-hub-look.hook'
import { HubLookKeeper } from './hub-look-keeper.component'

beforeEach(() => {
  resetHubLook()
  stubDesktopWindow()
})
afterEach(() => vi.unstubAllGlobals())

it('puts the saved look on the page and shows nothing itself', () => {
  const { container } = render(<HubLookKeeper saved={{ ...DEFAULT_LOOK, laptopStyle: 'glass' }} />)
  expect(container).toBeEmptyDOMElement()
  expect(document.documentElement).toHaveAttribute('data-hub-style', 'glass')
})
