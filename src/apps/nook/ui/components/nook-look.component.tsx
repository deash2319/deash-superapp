'use client'

import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { Cover } from '../../domain/nook-book.entity'
import { bookLook } from '../../domain/nook-cover-colour.entity'

type Colours = Pick<Cover, 'colour' | 'ink'>

const PLAIN: Colours = { colour: null, ink: null }

const LookContext = createContext<Colours>(PLAIN)

/**
 * A book's colours as tokens. They come from data, so they are set here and not in the theme:
 * `--nook-cover` with `--nook-cover-ink` on it for the book's own surfaces, and `--primary` for
 * buttons and links, readable on the page in light and dark (`bookLook`).
 */
export const lookStyle = (cover: Colours) => {
  const look = bookLook(cover)
  const primary = `light-dark(${look.accentLight}, ${look.accentDark})`
  return {
    '--nook-cover': look.colour,
    '--nook-cover-ink': look.ink,
    '--primary': primary,
    '--ring': primary,
    '--app-link': primary,
  } as CSSProperties
}

type NookLookProps = { cover: Colours | null | undefined; className?: string; children: ReactNode }

/** Everything inside takes its colour from this book's cover; the app's own without one. */
export const NookLook = ({ cover, className, children }: NookLookProps) => {
  const colours = cover ?? PLAIN
  return (
    <LookContext.Provider value={colours}>
      <div style={lookStyle(colours)} className={cn('flex flex-1 flex-col', className)}>
        {children}
      </div>
    </LookContext.Provider>
  )
}

/** The look around a component, for a sheet: it is drawn outside the page, so it sets it again. */
export const useNookLook = () => useContext(LookContext)
