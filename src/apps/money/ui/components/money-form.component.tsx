import type { ReactNode } from 'react'

/** A label above its field, as every Money form lays them out. */
export const MoneyField = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="flex min-w-0 flex-1 flex-col gap-1.5 type-caption">
    {label}
    {children}
  </label>
)

/** The one line that says what is wrong with a form, read out when it appears. */
export const MoneyFormError = ({ message }: { message: string }) =>
  message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null

/** A native select in the same style as `Input`. */
export const moneySelectClass =
  'h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring'
