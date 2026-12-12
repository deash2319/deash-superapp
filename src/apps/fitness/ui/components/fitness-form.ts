/** Shared field styling for the Gym sheets. */
export const FIELD = 'flex min-w-0 flex-1 flex-col gap-1.5 type-caption'

export const SELECT =
  'h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50'

/** A number from a form field, or null when it was left empty or is not a number. */
export const readNumber = (form: FormData, name: string) => {
  const raw = String(form.get(name) ?? '').trim()
  if (raw === '') return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

export const readText = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
