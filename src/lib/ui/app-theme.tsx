'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { loadThemeChoice, saveThemeChoice } from '@/lib/theme/theme.actions'
import { useThemeChoice, type ThemeServer } from '@/lib/theme/use-theme-choice.hook'

const ThemeRoot = createContext<HTMLElement | null>(null)

/** Where overlays must be rendered so that they keep the app's theme. */
export const useThemeRoot = () => useContext(ThemeRoot)

type ThemeChoiceState = ReturnType<typeof useThemeChoice>

const ThemeChoiceContext = createContext<ThemeChoiceState | null>(null)

/** The signed-in person's light/dark choice for the app around it; null outside an app. */
export const useAppThemeChoice = () => useContext(ThemeChoiceContext)

const SERVER: ThemeServer = { load: loadThemeChoice, save: saveThemeChoice }

type AppThemeProps = {
  slug: string
  children: ReactNode
  /** Where the choice is loaded and saved; tests pass a stand-in. */
  themeServer?: ThemeServer
}

/**
 * Applies `[data-app="<slug>"]` tokens to everything an app shows, and the person's light/dark
 * choice for this app (ADR-0012).
 */
export const AppTheme = ({ slug, children, themeServer = SERVER }: AppThemeProps) => {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const { choice, choose, error } = useThemeChoice({ slug, server: themeServer })
  const theme = useMemo(() => ({ choice, choose, error }), [choice, choose, error])
  return (
    <div
      ref={setRoot}
      data-app={slug}
      className="flex flex-1 flex-col bg-background text-foreground"
    >
      <ThemeChoiceContext.Provider value={theme}>
        <ThemeRoot.Provider value={root}>{children}</ThemeRoot.Provider>
      </ThemeChoiceContext.Provider>
    </div>
  )
}
