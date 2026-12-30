'use server'

import type { HealthStart } from './health'
import { loadHealthStart } from './health-sources'

/** Reads Health's numbers again, after something was logged or the laptop was away. */
export const loadHealthAction = async (): Promise<HealthStart | null> => loadHealthStart()
