'use client'

import { useEffect, type RefObject } from 'react'
import { canBendGlass, createLensFilter } from './hub-lens'

/** What gets a bent rim: every widget's surface, and the slim sidebar. */
const LENSES = '.hub-surface, .hub-rail'

type Lens = { key: string; filter: Element }

/**
 * Gives every card on the page its bent edge while Glass is on, and keeps up as cards appear, go
 * and change size. Where a browser can't bend, the plain blur of `hub-glass.css` stays: nothing
 * depends on this.
 */
export const useHubLenses = (defsRef: RefObject<SVGDefsElement | null>, isOn: boolean) => {
  useEffect(() => {
    const defs = defsRef.current
    const root = defs?.closest('[data-hub]')
    if (!isOn || !defs || !root || !canBendGlass()) return
    const lenses = new Map<HTMLElement, Lens>()
    let next = 0
    let handle = 0

    const drop = (element: HTMLElement) => {
      lenses.get(element)?.filter.remove()
      lenses.delete(element)
      element.style.backdropFilter = ''
    }
    const bend = (element: HTMLElement) => {
      const width = element.offsetWidth
      const height = element.offsetHeight
      const key = `${width}x${height}`
      if (lenses.get(element)?.key === key) return
      drop(element)
      // A card that is hidden at this width has no size, and needs no lens.
      if (width === 0 || height === 0) return
      const corner = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
      const radius = Math.min(corner, width / 2, height / 2)
      const id = `hub-lens-${(next += 1)}`
      const filter = createLensFilter(id, { width, height, radius })
      if (!filter) return
      defs.append(filter)
      element.style.backdropFilter = `url(#${id}) saturate(1.25)`
      lenses.set(element, { key, filter })
    }

    const sizes = new ResizeObserver(() => queue())
    const update = () => {
      handle = 0
      const found = new Set(root.querySelectorAll<HTMLElement>(LENSES))
      for (const element of [...lenses.keys()]) if (!found.has(element)) drop(element)
      for (const element of found) {
        // Observing twice is harmless: the observer keeps one entry per element.
        sizes.observe(element)
        bend(element)
      }
    }
    const queue = () => {
      if (!handle) handle = requestAnimationFrame(update)
    }
    const changes = new MutationObserver((records) => {
      // Our own filters are added inside this SVG; they change nothing on the page.
      if (records.some((record) => !defs.contains(record.target))) queue()
    })

    changes.observe(root, { childList: true, subtree: true })
    queue()
    return () => {
      cancelAnimationFrame(handle)
      changes.disconnect()
      sizes.disconnect()
      for (const element of [...lenses.keys()]) drop(element)
    }
  }, [defsRef, isOn])
}
