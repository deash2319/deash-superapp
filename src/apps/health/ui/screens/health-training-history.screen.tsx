'use client'

import { useState, type ComponentType, type ReactNode } from 'react'
import { useToday } from '@/lib/ui/use-today.hook'
import { toDayKey, type DayKey } from '../../domain/health-day.entity'
import { rangeDays, type HealthRange } from '../../domain/health-range.entity'
import { HealthHistoryTabs } from '../components/health-history-tabs.component'
import { HealthRangePicker } from '../components/health-range-picker.component'

/** The hills Fitness draws for some dates (ADR-0028). */
type TrainingHills = ComponentType<{
  tabs: ReactNode
  picker: ReactNode
  from: DayKey
  to: DayKey
}>

/** History, Fitness tab: Fitness's own hills, over the dates picked here. */
export const HealthTrainingHistoryScreen = ({ Hills }: { Hills: TrainingHills }) => {
  const today = toDayKey(useToday())
  const [range, setRange] = useState<HealthRange>({ weeks: 4 })
  const days = rangeDays(range, today)
  return (
    <Hills
      tabs={<HealthHistoryTabs current="Fitness" />}
      picker={<HealthRangePicker range={range} days={days} today={today} onChange={setRange} />}
      from={days[0] ?? today}
      to={days.at(-1) ?? today}
    />
  )
}
