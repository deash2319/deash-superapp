'use client'

import { useAppThemeChoice } from '@/lib/ui/app-theme'
import type { ThemeChoice } from './theme.entity'

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Match phone' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/**
 * The Appearance section of a mini-app's Settings: light, dark or match the phone, for the
 * signed-in person in this app only. It must sit inside the app's `AppTheme`.
 */
export const ThemeEntry = () => {
  const theme = useAppThemeChoice()
  if (!theme) return null

  return (
    <section
      aria-labelledby="appearance-heading"
      className="flex flex-col gap-2 rounded-lg border p-4"
    >
      <h2 id="appearance-heading" className="type-heading">
        Appearance
      </h2>
      <p className="type-caption">
        Light or dark, just for you in this app. Match phone follows your phone&apos;s setting.
      </p>
      <fieldset className="grid grid-cols-3 gap-1 rounded-md bg-muted p-1">
        <legend className="sr-only">Appearance</legend>
        {OPTIONS.map(({ value, label }) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-sm px-2 text-sm font-medium text-muted-foreground transition-colors duration-(--motion-fast) ease-standard has-checked:bg-card has-checked:text-card-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="appearance"
              value={value}
              checked={theme.choice === value}
              onChange={() => theme.choose(value)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </fieldset>
      {theme.error && (
        <p role="alert" className="type-caption">
          {theme.error}
        </p>
      )}
    </section>
  )
}
