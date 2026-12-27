import { z } from 'zod'

/** A stretch of time with the aligners out. `endedAt` is null while they are still out. */
export type OutBreak = {
  id: string
  treatmentId: string
  startedAt: Date
  endedAt: Date | null
}

/** A past break entered or edited by hand: both ends are known. */
export const outBreakTimesSchema = z
  .object({ startedAt: z.date(), endedAt: z.date() })
  .refine(({ startedAt, endedAt }) => endedAt > startedAt, {
    message: 'Back in needs to be after the time out. For overnight, set the next day.',
    path: ['endedAt'],
  })

export type OutBreakTimes = z.infer<typeof outBreakTimesSchema>

export const isOpen = (outBreak: OutBreak) => outBreak.endedAt === null

/**
 * The open break, ended now. A break has to end after it starts, and `now` can be at or before the
 * start (two quick taps, or it was opened on a phone whose clock runs ahead), so it then ends one
 * second after the start.
 */
export const endBreak = (open: OutBreak, now: Date) => ({
  ...open,
  endedAt: new Date(Math.max(now.getTime(), open.startedAt.getTime() + 1000)),
})

export const findOpenBreak = (breaks: readonly OutBreak[]) => breaks.find(isOpen)
