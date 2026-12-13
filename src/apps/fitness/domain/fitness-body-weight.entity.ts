import { z } from 'zod'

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
