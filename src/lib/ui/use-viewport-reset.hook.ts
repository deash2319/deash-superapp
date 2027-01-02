import { useEffect } from 'react'

/** Long enough for the keyboard to finish sliding away. */
const SETTLE_MS = 300
const TYPED_IN = 'input, textarea, select, [contenteditable="true"]'

/** The shown part of the window is moved or cut short, and not because of a pinch. */
const isStuck = (view: VisualViewport) =>
  Math.abs(view.scale - 1) < 0.01 && (view.offsetTop > 1 || window.innerHeight - view.height > 1)

/** One pixel and back makes the phone lay the window out again; the page stays where it was. */
const nudge = () => {
  const { scrollX, scrollY } = window
  window.scrollTo(scrollX, scrollY > 0 ? scrollY - 1 : 1)
  window.scrollTo(scrollX, scrollY)
}

/**
 * Puts bars fixed to the window back after the keyboard closes. From iOS 26 the window can stay
 * moved then, which leaves a bottom bar part of the way up the screen (WebKit 297779, 300523).
 * It acts once each time that happens, and never while something is being typed.
 *
 * HACK: works around WebKit — remove when both bugs are fixed on our phones.
 */
export const useViewportReset = () => {
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let hasNudged = false
    const check = () => {
      if (document.activeElement?.matches(TYPED_IN)) return
      if (!isStuck(view)) {
        hasNudged = false
        return
      }
      if (hasNudged) return
      hasNudged = true
      nudge()
    }
    const settle = () => {
      clearTimeout(timer)
      timer = setTimeout(check, SETTLE_MS)
    }
    const settleAfterTyping = () => {
      hasNudged = false
      settle()
    }
    view.addEventListener('resize', settle)
    view.addEventListener('scroll', settle)
    document.addEventListener('focusout', settleAfterTyping)
    return () => {
      clearTimeout(timer)
      view.removeEventListener('resize', settle)
      view.removeEventListener('scroll', settle)
      document.removeEventListener('focusout', settleAfterTyping)
    }
  }, [])
}
