import { vi } from 'vitest'

type Listener = () => void

/**
 * A wide window for desktop layout tests (ADR-0021): only `min-width` queries match, so the
 * desktop layouts and the open sidebar show, while `prefers-color-scheme` and `display-mode`
 * stay off. `resize(false)` turns it back into a phone and tells every listener. Undo it with
 * `vi.unstubAllGlobals()`.
 */
export const stubDesktopWindow = () => {
  const listeners = new Set<Listener>()
  const state = { isWide: true }
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return state.isWide && query.includes('min-width')
    },
    media: query,
    addEventListener: (_: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  }))
  return {
    resize: (isWide: boolean) => {
      state.isWide = isWide
      listeners.forEach((listener) => listener())
    },
  }
}
