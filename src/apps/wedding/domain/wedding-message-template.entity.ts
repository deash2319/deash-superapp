/**
 * Invite messages: a template body with {{placeholders}}, filled per guest, opened in WhatsApp
 * ready to send. Sending stays a tap by a person (automatic sending is in the Parking lot).
 */

const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}/g

/** Fills each {{key}} that has a value; lists the keys that don't, so the planner can flag them. */
export const fillTemplate = (body: string, values: Readonly<Record<string, string>>) => {
  const missing: string[] = []
  const text = body.replace(PLACEHOLDER, (whole, key: string) => {
    const value = values[key]
    if (value) return value
    if (!missing.includes(key)) missing.push(key)
    return whole
  })
  return { text, missing }
}

/** A wa.me link that opens a chat with the message typed in. 8-digit numbers are Singapore's. */
export const whatsAppLink = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, '')
  const number = digits.length === 8 ? `65${digits}` : digits
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}

/**
 * The template a guest gets: their own pick first, otherwise their categories' template when the
 * categories agree. `conflict` means the categories disagree and someone has to pick.
 */
export const templateFor = (
  guestTemplateId: string | null,
  categories: readonly { templateId: string | null }[],
) => {
  if (guestTemplateId) return { templateId: guestTemplateId, conflict: false }
  const ids = [
    ...new Set(categories.map((category) => category.templateId).filter((id) => id !== null)),
  ]
  if (ids.length > 1) return { templateId: null, conflict: true }
  return { templateId: ids[0] ?? null, conflict: false }
}
