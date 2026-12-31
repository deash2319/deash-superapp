'use client'

import type { ReactNode } from 'react'
import { SheetsOnTheRight } from '@/lib/ui/sheet'
import { liveFitness } from '../../server/fitness.client'
import type { FitnessOverview } from '../../server/fitness.container'
import { FitnessStore } from './fitness-store.component'

/**
 * Fitness's data for its laptop screens, which Health shows (ADR-0028). The same store and use
 * cases as on the phone, without the phone's page and tab bar; its sheets open on the right.
 */
export const FitnessFrame = ({
  children,
  initial,
}: {
  children: ReactNode
  initial: FitnessOverview | null
}) => (
  <FitnessStore app={liveFitness} initial={initial}>
    <SheetsOnTheRight>{children}</SheetsOnTheRight>
  </FitnessStore>
)
