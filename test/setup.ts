import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => cleanup())

// jsdom answers width queries for a 1024 px window, which counts as a desktop here (ADR-0021).
// Tests run as a 390 px phone instead, unless they stub a wide window (test/desktop-window.ts).
// Set directly, not stubbed, so `vi.unstubAllGlobals()` comes back to this phone.
const PHONE_WIDTH = 390
const px = (query: string, feature: string) => {
  const found = new RegExp(`${feature}:\\s*(\\d+)px`).exec(query)
  return found ? Number(found[1]) : null
}
const phoneMatchMedia = (query: string) => {
  const min = px(query, 'min-width')
  const max = px(query, 'max-width')
  const matches =
    (min !== null || max !== null) &&
    (min === null || PHONE_WIDTH >= min) &&
    (max === null || PHONE_WIDTH <= max)
  return {
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  } as MediaQueryList
}

// Some test files run without a window (server code).
if (typeof window !== 'undefined') window.matchMedia = phoneMatchMedia
