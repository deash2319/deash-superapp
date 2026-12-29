/** Shared field styling for the Gym sheets. */
export const FIELD = 'flex min-w-0 flex-1 flex-col gap-1.5 type-caption'

/** A number from a form field, or null when it was left empty or is not a number. */
export const readNumber = (form: FormData, name: string) => {
  const raw = String(form.get(name) ?? '').trim()
  if (raw === '') return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

export const readText = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
