import { z } from 'zod'

/**
 * Who an event is for: one badge per household member and one shared "us" badge.
 * Was the `people` table in the old app ('ash', 'deon', 'joint'); names and colours stay editable and shared.
 */
export type Badge = {
  id: string
  /** The household member this badge stands for; null for the shared badge. */
  memberId: string | null
  name: string
  colour: string
  position: number
}

export const hexColourSchema = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #1f8a70.')

export const badgeChangeSchema = z.object({
  name: z.string().trim().min(1).max(20).optional(),
  colour: hexColourSchema.optional(),
})
export type BadgeChange = z.infer<typeof badgeChangeSchema>

export const isSharedBadge = (badge: Pick<Badge, 'memberId'>) => badge.memberId === null

export const sortBadges = (badges: readonly Badge[]) =>
  [...badges].sort((a, b) => a.position - b.position)

/** The person's own badge, which what they add goes on unless they say otherwise. */
export const ownBadgeId = (badges: readonly Badge[], userId: string) => {
  const inOrder = sortBadges(badges)
  return (inOrder.find((badge) => badge.memberId === userId) ?? inOrder[0])?.id ?? ''
}

const channel = (part: string) => {
  const value = Number.parseInt(part, 16) / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** How bright a colour looks, from 0 (black) to 1 (white), as WCAG measures contrast. */
const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = (hex.replace('#', '').match(/.{2}/g) ?? []).map(channel)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Where black and white text are equally easy to read; either side, one of them passes AA. */
const EVEN_LUMINANCE = 0.179

/** Which text can be read on a badge's colour, as people pick pale ones too. */
export const inkOn = (colour: string): 'light' | 'dark' =>
  luminance(colour) > EVEN_LUMINANCE ? 'dark' : 'light'

/** A colour with transparency, for the soft fill behind a badge's name. */
export const tint = (hex: string, alpha: number) => {
  const [r = 0, g = 0, b = 0] = (hex.replace('#', '').match(/.{2}/g) ?? []).map((part) =>
    Number.parseInt(part, 16),
  )
  return `rgba(${r},${g},${b},${alpha})`
}
