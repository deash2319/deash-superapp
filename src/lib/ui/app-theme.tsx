'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'

const ThemeRoot = createContext<HTMLElement | null>(null)

/** Where overlays must be rendered so that they keep the app's theme. */
export const useThemeRoot = () => useContext(ThemeRoot)

/** Applies `[data-app="<slug>"]` tokens to everything an app shows. */
export const AppTheme = ({ slug, children }: { slug: string; children: ReactNode }) => {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  return (
    <div
      ref={setRoot}
      data-app={slug}
      className="flex flex-1 flex-col bg-background text-foreground"
    >
      <ThemeRoot.Provider value={root}>{children}</ThemeRoot.Provider>
    </div>
  )
}
