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

/** A colour with transparency, for the soft fill behind a badge's name. */
export const tint = (hex: string, alpha: number) => {
  const [r = 0, g = 0, b = 0] = (hex.replace('#', '').match(/.{2}/g) ?? []).map((part) =>
    Number.parseInt(part, 16),
  )
  return `rgba(${r},${g},${b},${alpha})`
}
