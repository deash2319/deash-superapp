'use client'

import { HistoryIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppThemePill } from '@/lib/ui/app-theme'
import { Card } from '@/lib/ui/card'
import { DesktopPage } from '@/lib/ui/desktop-page'
import { Select } from '@/lib/ui/select'
import { EmptyState } from '@/lib/ui/states'
import { useSize } from '@/lib/ui/use-size.hook'
import { hillSessions, hillWeeks } from '../../domain/fitness-hills.entity'
import { TONES } from '../components/fitness-hill-shapes'
import { HillsChart, OneLiftChart } from '../components/fitness-hills-chart.component'
import { SessionPanel } from '../components/fitness-session-panel.component'
import { WorkoutSheet } from '../components/fitness-workout-sheet.component'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

const KEY = [
  [TONES.push, 'Push'],
  [TONES.pull, 'Pull'],
  [TONES.legs, 'Legs'],
  [TONES.core, 'Core'],
  ['var(--lift-cardio)', 'Cardio'],
] as const

type FitnessHillsScreenProps = {
  /** The page's own switch between histories, beside the title. */
  tabs: ReactNode
  /** Picks the dates below. */
  picker: ReactNode
  /** YYYY-MM-DD, from a Monday to a Sunday. */
  from: string
  to: string
}

/**
 * Training as hills, for a laptop: Health shows it as its Fitness history (ADR-0028). Weeks scroll,
 * or one lift is picked and shown alone.
 */
export const FitnessHillsScreen = ({ tabs, picker, from, to }: FitnessHillsScreenProps) => {
  const { data } = useFitnessStore()
  const { ref, size } = useSize<HTMLDivElement>({ width: 900, height: 700 })
  const [liftId, setLiftId] = useState('')
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  const all = useMemo(
    () =>
      hillSessions({
        workouts: data.workouts,
        sets: data.liftSets,
        cardio: data.cardioEntries,
        exercises: data.exercises,
      }),
    [data],
  )
  const sessions = all.filter(({ day }) => day >= from && day <= to)
  const weeks = hillWeeks(all, from, to)
  const lifts = [
    ...new Map(
      sessions
        .flatMap(({ hills }) => hills)
        .flatMap((hill) => (hill.kind === 'lift' ? [[hill.exerciseId, hill.name] as const] : [])),
    ),
  ].toSorted(([, a], [, b]) => a.localeCompare(b))
  const oneLift = lifts.some(([id]) => id === liftId) ? liftId : ''
  const shown = oneLift
    ? sessions.filter(({ hills }) =>
        hills.some((hill) => hill.kind === 'lift' && hill.exerciseId === oneLift),
      )
    : sessions
  const picked = shown.find(({ workoutId }) => workoutId === pickedId) ?? shown.at(-1) ?? null

  // Opens on the newest week, and again only when the dates change, never while looking around.
  const scroller = useRef<HTMLDivElement>(null)
  const isDrawn = size !== null && weeks.length > 0
  useEffect(() => {
    if (isDrawn && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [isDrawn, from, to, oneLift])

  return (
    <DesktopPage
      title="History"
      titleClassName="text-xl font-medium"
      className="h-dvh min-h-[40rem] flex-none gap-3.5 pt-6 pb-6"
      extra={
        <div className="-ml-3 flex flex-wrap items-center gap-2.5">
          {tabs}
          <Select
            aria-label="Exercise"
            value={oneLift}
            onChange={(event) => setLiftId(event.target.value)}
            className="h-9.5 w-52 rounded-xl bg-card text-sm"
          >
            <option value="">All exercises</option>
            {lifts.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <p className="flex gap-3 text-[13px] text-muted-foreground max-xl:hidden">
            {KEY.map(([color, label]) => (
              <span key={label} className="flex items-center gap-1.5">
                <i className="size-2.5 rounded-[3px]" style={{ background: color }} />
                {label}
              </span>
            ))}
          </p>
        </div>
      }
      action={
        <div className="flex items-center gap-2">
          {picker}
          <AppThemePill />
        </div>
      }
    >
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_17rem] gap-3.5 xl:grid-cols-[minmax(0,1fr)_19.75rem]">
        <Card
          isDense
          as="section"
          aria-label="Workouts"
          className="flex min-h-0 flex-col gap-2 px-5 pt-3 pb-3.5"
        >
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
            <div ref={ref} className="h-full">
              {sessions.length === 0 && (
                <EmptyState
                  icon={<HistoryIcon aria-hidden className="size-8 text-muted-foreground" />}
                  title="No workouts in these dates"
                  message="Pick other dates, or log a workout in Fitness on your phone."
                />
              )}
              {size && isDrawn && !oneLift && (
                <HillsChart
                  weeks={weeks}
                  width={size.width}
                  view={size.height}
                  pickedId={picked?.workoutId ?? null}
                  onPick={setPickedId}
                />
              )}
              {size && isDrawn && oneLift && (
                <OneLiftChart
                  sessions={shown}
                  exerciseId={oneLift}
                  from={from}
                  to={to}
                  width={size.width}
                  height={size.height}
                  pickedId={picked?.workoutId ?? null}
                  onPick={setPickedId}
                />
              )}
            </div>
          </div>
          <p className="text-[13px] text-muted-foreground">
            Hills stand in the order you logged them. Each peak is a set, and taller is closer to
            your best. A thread leads to the next time: thick is heavier, dashed is lighter.
          </p>
        </Card>
        {picked && <SessionPanel session={picked} onOpen={() => setOpenId(picked.workoutId)} />}
      </div>
      <WorkoutSheet
        workout={data.workouts.find((workout) => workout.id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </DesktopPage>
  )
}
