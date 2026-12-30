import { z } from 'zod'
import { toDayKey } from './fitness-day.entity'

/** A weigh-in. Calorie estimates use the newest one. */
export type BodyWeight = {
  id: string
  personId: string
  /** YYYY-MM-DD */
  measuredOn: string
  weightKg: number
}

export const bodyWeightDraftSchema = z.object({
  measuredOn: z.iso.date(),
  weightKg: z.number().min(20).max(400),
})

export type BodyWeightDraft = z.infer<typeof bodyWeightDraftSchema>

export const latestBodyWeight = (weights: readonly BodyWeight[]) =>
  weights.reduce<BodyWeight | null>(
    (latest, weight) => (!latest || weight.measuredOn > latest.measuredOn ? weight : latest),
    null,
  )

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The weigh-in nearest the day `date` falls on, so a session logged for last month uses last
 * month's weight. The later one when two are equally near.
 */
export const bodyWeightNear = (weights: readonly BodyWeight[], date: Date) => {
  const day = Date.parse(toDayKey(date))
  const daysAway = (weight: BodyWeight) => Math.abs(Date.parse(weight.measuredOn) - day) / DAY_MS
  return weights.reduce<BodyWeight | null>((nearest, weight) => {
    if (!nearest) return weight
    const closer = daysAway(weight) - daysAway(nearest)
    return closer < 0 || (closer === 0 && weight.measuredOn > nearest.measuredOn) ? weight : nearest
  }, null)
}
