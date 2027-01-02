'use server'

import type { DayAnswer, HealthStart } from './health'
import { loadHealthStart } from './health-sources'
import { markDayAction } from './macros'

/** Reads Health's numbers again, after something was logged or the laptop was away. */
export const loadHealthAction = async (): Promise<HealthStart | null> => loadHealthStart()

/**
 * Saves what was said about a day in Macros, with the food it is about, as Health keeps nothing
 * (ADR-0028). Null takes it back; false when it could not be saved.
 */
export const answerDayAction = async (day: string, answer: DayAnswer | null): Promise<boolean> =>
  (await markDayAction({ day, meal: null, said: answer })).ok
