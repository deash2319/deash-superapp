import { z } from 'zod'

/** How many books someone wants to finish in a year. */
export type Goal = { id: string; ownerId: string; year: number; books: number }

export const goalSchema = z.object({
  year: z.number().int().min(2000).max(2200),
  books: z.number().int().min(1).max(999),
})

export type GoalInput = z.input<typeof goalSchema>
