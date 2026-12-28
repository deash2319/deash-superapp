'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { ThemeChoice } from '@/lib/theme/theme.entity'
import { ThemePill } from '@/lib/theme/theme-pill'
import { loadThemeChoice, saveThemeChoice } from '@/lib/theme/theme.actions'
import { useThemeChoice, type ThemeServer } from '@/lib/theme/use-theme-choice.hook'

const ThemeRoot = createContext<HTMLElement | null>(null)

/** Where overlays must be rendered so that they keep the app's theme. */
export const useThemeRoot = () => useContext(ThemeRoot)

type ThemeChoiceState = ReturnType<typeof useThemeChoice>

const ThemeChoiceContext = createContext<ThemeChoiceState | null>(null)

/** The signed-in person's light/dark choice for the app around it; null outside an app. */
export const useAppThemeChoice = () => useContext(ThemeChoiceContext)

/**
 * The sun and moon pill for the app around it, for an app that places it in its own header
 * (`<AppTheme pill="inline">`). Shows nothing outside an app.
 */
export const AppThemePill = ({ className }: { className?: string }) => {
  const theme = useAppThemeChoice()
  return theme ? <ThemePill {...theme} className={className} /> : null
}

const SERVER: ThemeServer = { load: loadThemeChoice, save: saveThemeChoice }

type AppThemeProps = {
  slug: string
  children: ReactNode
  /**
   * Where the sun and moon pill goes: the top right corner (the default; screens leave room for
   * it with `--theme-pill-room`), or `inline` when the app puts `<AppThemePill />` in its header.
   */
  pill?: 'corner' | 'inline'
  /** Where the choice is loaded and saved; tests pass a stand-in. */
  themeServer?: ThemeServer
  /**
   * The saved choice read on the server by `AppFrame` (null: nothing saved). When given, the
   * choice is not loaded again from the browser.
   */
  initialChoice?: ThemeChoice | null
}

/**
 * Applies `[data-app="<slug>"]` tokens to everything an app shows, and the person's light/dark
 * choice for this app, with the pill that switches it (ADR-0012).
 */
export const AppTheme = ({
  slug,
  children,
  pill = 'corner',
  themeServer = SERVER,
  initialChoice,
}: AppThemeProps) => {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const { choice, choose, error } = useThemeChoice({
    slug,
    server: themeServer,
    initial: initialChoice,
  })
  const theme = useMemo(() => ({ choice, choose, error }), [choice, choose, error])
  return (
    <div
      ref={setRoot}
      data-app={slug}
      data-pill={pill}
      className="relative flex flex-1 flex-col bg-background text-foreground"
    >
      <ThemeChoiceContext.Provider value={theme}>
        <ThemeRoot.Provider value={root}>
          {pill === 'corner' && <ThemePill {...theme} className="absolute top-1 right-2 z-20" />}
          {children}
        </ThemeRoot.Provider>
      </ThemeChoiceContext.Provider>
    </div>
  )
}
