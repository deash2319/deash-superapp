import { z } from 'zod'
import { nutritionSchema, type Nutrition } from './macros-nutrition.entity'

/** One person's daily goals. */
export type Targets = Nutrition & { personId: string }

/** Goals typed on the Targets screen: calories must leave room for a day of eating. */
export const targetsSchema = nutritionSchema.extend({
  calories: nutritionSchema.shape.calories.min(800, 'Use at least 800 kcal.'),
})

export type TargetsInput = z.infer<typeof targetsSchema>
