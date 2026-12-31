'use client'

import { CalendarRangeIcon, SparklesIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'
import { dayWithWeekday } from '../../domain/fitness-day.entity'
import { routineWeek } from '../../domain/fitness-routine.entity'
import { ROUTINE_GOALS } from '../../domain/fitness.constants'
import { NotMedicalAdvice } from '../components/fitness-not-medical.component'
import { RoutineCoachSheet } from '../components/fitness-routine-coach-sheet.component'
import { RoutineDays } from '../components/fitness-routine-days.component'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

/** The active routine day by day, and the coach to build a new one. */
export const FitnessPlanScreen = () => {
  const { data } = useFitnessStore()
  const now = useNow()
  const [isCoachOpen, setIsCoachOpen] = useState(false)
  const routine = data.routine

  const coach = (
    <>
      <Button
        variant={routine ? 'secondary' : 'primary'}
        size="block"
        onClick={() => setIsCoachOpen(true)}
      >
        <SparklesIcon aria-hidden />
        {routine ? 'Rebuild with the coach' : 'Build with the coach'}
      </Button>
      <RoutineCoachSheet open={isCoachOpen} onOpenChange={setIsCoachOpen} />
    </>
  )

  if (!routine) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="type-title">Plan</h1>
        <EmptyState
          icon={<CalendarRangeIcon aria-hidden className="size-8 text-muted-foreground" />}
          title="No routine yet"
          message="The AI coach builds one from your 3-rep maxes, working around your injuries."
        />
        {coach}
        <NotMedicalAdvice />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="type-title">{routine.name}</h1>
        <p className="type-caption">
          {ROUTINE_GOALS[routine.goal]} · {routine.daysPerWeek} days a week · Week{' '}
          {routineWeek(routine, now)}
          {routine.madeBy === 'ai' && ' · built by the coach'}
        </p>
      </header>
      {data.upcomingRoutine && (
        <p role="status">
          {data.upcomingRoutine.name} takes over on {dayWithWeekday(data.upcomingRoutine.startedOn)}
          .
        </p>
      )}
      {routine.summary && <p>{routine.summary}</p>}
      <RoutineDays days={routine.days} exercises={data.exercises} injuries={data.injuries} />
      {coach}
      <NotMedicalAdvice />
    </div>
  )
}
