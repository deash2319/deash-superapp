import { z } from 'zod'
import { dateKeySchema } from './nook-book.entity'

/** What someone thought of a finished book. */
export type Review = {
  id: string
  ownerId: string
  bookId: string
  /** 1 is half a star, 10 is five stars; null when it was not rated. */
  halfStars: number | null
  line: string | null
  /** True keeps it from the other person; the database enforces it (ADR-0032). */
  isHidden: boolean
}

export const finishSchema = z.object({
  bookId: z.uuid(),
  finishedOn: dateKeySchema,
  halfStars: z.number().int().min(1).max(10).nullable(),
  line: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .transform((value) => value || null),
  isHidden: z.boolean(),
})

export type FinishInput = z.input<typeof finishSchema>

/** A rating in words: "3.5 stars", "1 star", "Not rated". */
export const starsLabel = (halfStars: number | null) => {
  if (halfStars === null) return 'Not rated'
  const stars = halfStars / 2
  return `${stars} ${stars === 1 ? 'star' : 'stars'}`
}
