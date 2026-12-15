'use client'

import { Moon, Sun } from 'lucide-react'
import { useEffect } from 'react'
import { toast } from '@/lib/ui/toast'
import type { ThemeChoice } from './theme.entity'
import { usePrefersDark } from './use-prefers-dark.hook'

type ThemePillProps = {
  choice: ThemeChoice
  choose: (next: ThemeChoice) => unknown
  error: string | null
  className?: string
}

/**
 * The sun and moon pill at the top right of every app (ADR-0012): one tap switches this app
 * between light and dark for the signed-in person. Until the first tap it follows the phone.
 * The knob's place comes from the page's colours in CSS (globals.css), so it is right from the
 * first paint; its colours are each app's `--theme-pill-*` tokens.
 */
export const ThemePill = ({ choice, choose, error, className = '' }: ThemePillProps) => {
  const phoneDark = usePrefersDark()
  const dark = choice === 'dark' || (choice === 'system' && phoneDark)

  useEffect(() => {
    if (error) toast.error(error)
  }, [error])

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onClick={() => choose(dark ? 'light' : 'dark')}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full p-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${className}`}
    >
      <span className="relative block h-8 w-15 rounded-full bg-(--theme-pill-track) text-foreground">
        <span
          aria-hidden="true"
          className="theme-pill-knob absolute top-1 left-1 size-6 rounded-full bg-(--theme-pill-knob) shadow-sm ring-1 ring-(--theme-pill-ring) transition-[translate] duration-(--motion-normal) ease-standard"
        />
        <Sun aria-hidden="true" className="absolute top-2 left-2 size-4" strokeWidth={2.25} />
        <Moon aria-hidden="true" className="absolute top-2 right-2 size-4" strokeWidth={2.25} />
      </span>
    </button>
  )
}
