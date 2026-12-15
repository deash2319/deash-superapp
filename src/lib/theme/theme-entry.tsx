'use client'

import { useAppThemeChoice } from '@/lib/ui/app-theme'
import { usePrefersDark } from './use-prefers-dark.hook'

/**
 * The Appearance section of a mini-app's Settings. The sun and moon pill at the top right picks
 * light or dark; this switch goes back to following the phone. It must sit inside the app's
 * `AppTheme`.
 */
export const ThemeEntry = () => {
  const theme = useAppThemeChoice()
  const phoneDark = usePrefersDark()
  if (!theme) return null

  const following = theme.choice === 'system'
  // Turning it off keeps what is on screen now, so nothing jumps.
  const toggle = () => theme.choose(following ? (phoneDark ? 'dark' : 'light') : 'system')

  return (
    <section
      aria-labelledby="appearance-heading"
      className="flex flex-col gap-2 rounded-lg border p-4"
    >
      <h2 id="appearance-heading" className="type-heading">
        Appearance
      </h2>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <span id="follow-phone-label" className="text-sm font-medium">
            Follow my phone
          </span>
          <span className="type-caption">
            The sun and moon at the top right switch this app between light and dark, just for you.
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={following}
          aria-labelledby="follow-phone-label"
          onClick={toggle}
          className="group inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="relative block h-7 w-12 rounded-full bg-input transition-colors duration-(--motion-fast) ease-standard group-aria-checked:bg-primary">
            <span
              aria-hidden="true"
              className="absolute top-1 left-1 size-5 rounded-full bg-card shadow-sm transition-[translate] duration-(--motion-fast) ease-standard group-aria-checked:translate-x-5"
            />
          </span>
        </button>
      </div>
      {theme.error && (
        <p role="alert" className="type-caption">
          {theme.error}
        </p>
      )}
    </section>
  )
}
