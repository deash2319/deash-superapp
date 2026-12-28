/** Trimmed text with inner runs of spaces collapsed, or null when empty or longer than `max`. */
export const cleanText = (value: string, max: number) => {
  const text = value.replace(/\s+/g, ' ').trim()
  return text === '' || text.length > max ? null : text
}

/** An optional note: empty means none; too long means invalid (`undefined`). */
export const cleanNote = (value: string | null | undefined, max: number) => {
  const text = (value ?? '').trim()
  if (text === '') return null
  return text.length > max ? undefined : text
}
