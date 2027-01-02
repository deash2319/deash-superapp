'use client'

import type { ComponentType, ReactNode } from 'react'
import type { DayKey } from '../../domain/health-day.entity'
import { needsLook, netOf, statusOf } from '../../domain/health-log.entity'
import { HealthDayQuestion } from '../components/health-day-question.component'
import { HealthHistoryTabs, TRAINING_HREF } from '../components/health-history-tabs.component'
import { useHealthStore } from '../hooks/use-health-store.hook'

/** The trail of days that Macros draws (ADR-0028). It asks Health which days count. */
type FoodTrail = ComponentType<{
  tabs: ReactNode
  judge: {
    netOf: (day: DayKey) => number | null
    isLeftOut: (day: DayKey) => boolean
    needsLook: (day: DayKey) => boolean
    questionFor: (day: DayKey) => ReactNode
  }
  trainingHref: string
  day?: DayKey | null
  onChanged: () => void
}>

/** History, Macros tab: Macros' own trail of meals, with Health's rules for what counts. */
export const HealthFoodHistoryScreen = ({
  Trail,
  day = null,
}: {
  Trail: FoodTrail
  day?: DayKey | null
}) => {
  const { own, refresh } = useHealthStore()
  return (
    <Trail
      tabs={<HealthHistoryTabs current="Macros" />}
      judge={{
        netOf: (one) => netOf(own, one),
        isLeftOut: (one) => statusOf(own, one) === 'left-out',
        needsLook: (one) => needsLook(own, one),
        questionFor: (one) => <HealthDayQuestion day={one} isInPanel />,
      }}
      trainingHref={TRAINING_HREF}
      day={day}
      onChanged={refresh}
    />
  )
}
