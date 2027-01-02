/** Books with no page count get an ordinary spine. */
const ORDINARY_PAGES = 300

/** Spine widths in pixels: thin enough to fit many, wide enough for a title and a finger. */
const THIN = 28
const THICK = 64

/** How wide a book stands on the shelf: thicker for a longer read. */
export const spineWidth = (pages: number | null) =>
  Math.round(Math.min(THICK, Math.max(THIN, (pages ?? ORDINARY_PAGES) / 8)))

const SHORT = 158
const HEIGHT_STEPS = 8
const STEP = 4

/**
 * How tall it stands. Nobody knows a book's real height, so it comes from the id: books differ, as
 * on a real shelf, and each one always looks the same.
 */
export const spineHeight = (id: string) => {
  const sum = [...id].reduce((total, letter) => total + letter.charCodeAt(0), 0)
  return SHORT + (sum % HEIGHT_STEPS) * STEP
}
