'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useIsGlass } from '@/lib/hub-prefs/use-hub-look.hook'
import type { ThemeChoice } from '@/lib/theme/theme.entity'
import { ThemePill } from '@/lib/theme/theme-pill'
import { loadThemeChoice, saveThemeChoice } from '@/lib/theme/theme.actions'
import { useThemeChoice, type ThemeServer } from '@/lib/theme/use-theme-choice.hook'
import { cn } from '@/lib/utils'
import { useViewportReset } from './use-viewport-reset.hook'

const ThemeRoot = createContext<HTMLElement | null>(null)

/** Where overlays must be rendered so that they keep the app's theme. */
export const useThemeRoot = () => useContext(ThemeRoot)

type ThemeChoiceState = ReturnType<typeof useThemeChoice>

const ThemeChoiceContext = createContext<ThemeChoiceState | null>(null)

/** The signed-in person's light/dark choice for the app around it; null outside an app. */
export const useAppThemeChoice = () => useContext(ThemeChoiceContext)

const BesideThePill = createContext<ReactNode>(null)

/**
 * Puts a control of the app's frame just before the sun and moon pill on every page inside, such
 * as Health's Feedback button. A page borrowed from another app needs no change.
 */
export const BesideThemePill = ({
  control,
  children,
}: {
  control: ReactNode
  children: ReactNode
}) => <BesideThePill value={control}>{children}</BesideThePill>

/**
 * The sun and moon pill for the app around it, for an app that places it in its own header
 * (`<AppTheme pill="inline">`). Shows nothing outside an app.
 */
export const AppThemePill = ({ className }: { className?: string }) => {
  const theme = useAppThemeChoice()
  const control = useContext(BesideThePill)
  if (!theme) return null
  if (!control) return <ThemePill {...theme} className={className} />
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      {control}
      <ThemePill {...theme} />
    </span>
  )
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
   * The person's saved choices by app, read on the server by `AppFrame`. When given, the choice is
   * not loaded again from the browser.
   */
  savedChoices?: Readonly<Record<string, ThemeChoice | undefined>>
}

/** The hub's slug: in Glass its light or dark choice covers every app (ADR-0026). */
const SHARED_SLUG = 'shell'

/**
 * Applies `[data-app="<slug>"]` tokens to everything an app shows, and the person's light/dark
 * choice, with the pill that switches it: this app's own in Classic (ADR-0012), the one shared with
 * the hub in Glass (ADR-0026).
 */
export const AppTheme = ({
  slug,
  children,
  pill = 'corner',
  themeServer = SERVER,
  savedChoices,
}: AppThemeProps) => {
  useViewportReset()
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const choiceSlug = useIsGlass() ? SHARED_SLUG : slug
  const { choice, choose, error } = useThemeChoice({
    slug: choiceSlug,
    server: themeServer,
    initial: savedChoices && (savedChoices[choiceSlug] ?? null),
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
          {/* Hides what scrolls up behind the clock and the island. No height where the phone keeps
              that strip to itself. */}
          <div
            aria-hidden
            data-top-cover
            className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-background"
          />
        </ThemeRoot.Provider>
      </ThemeChoiceContext.Provider>
    </div>
  )
}
