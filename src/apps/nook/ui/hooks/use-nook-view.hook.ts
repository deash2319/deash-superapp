import { useState } from 'react'

const keyOf = (screen: string) => `nook-view-${screen}`

const readView = (screen: string) => {
  try {
    return localStorage.getItem(keyOf(screen)) === 'second'
  } catch {
    return false
  }
}

/**
 * Which of a screen's two views is open (covers or shelf, notes or page edge), remembered on this
 * device. Private browsing can refuse storage; the choice then lasts until the page closes.
 */
export const useNookView = (screen: 'library' | 'notes') => {
  const [isSecond, setIsSecond] = useState(() => readView(screen))
  const choose = (next: boolean) => {
    setIsSecond(next)
    try {
      localStorage.setItem(keyOf(screen), next ? 'second' : 'first')
    } catch {
      // Nothing to do: it still works for now.
    }
  }
  return [isSecond, choose] as const
}
