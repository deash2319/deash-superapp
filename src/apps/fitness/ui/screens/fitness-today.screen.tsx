'use client'

import { CloudOffIcon, HeartPulseIcon, PlayIcon, PlusIcon, SparklesIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { usePushStatus, type PushStatus } from '@/lib/push/use-push.hook'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { toast } from '@/lib/ui/toast'
import { DEFAULT_REST_SECONDS, LONG_WORKOUT_MINUTES } from '../../domain/fitness.constants'
import type { SetTrouble } from '../../domain/fitness-set-queue.entity'
import type { Exercise } from '../../domain/fitness-exercise.entity'
import { nextRoutineDay, routineWeek, type RoutineDay } from '../../domain/fitness-routine.entity'
import { lastSetsFor, sessionExercises } from '../../domain/fitness-session.entity'
import {
  isOpenWorkout,
  isThisWeek,
  likelyEnd,
  workoutMinutes,
  type Workout,
} from '../../domain/fitness-workout.entity'
import { AddExerciseSheet } from '../components/fitness-add-exercise-sheet.component'
import { BodyCheckCard } from '../components/fitness-body-check-card.component'
import { CardioSheet } from '../components/fitness-cardio-sheet.component'
import { CoachTodaySheet } from '../components/fitness-coach-today-sheet.component'
import { ExerciseCard } from '../components/fitness-exercise-card.component'
import { FinishSheet, type FinishTarget } from '../components/fitness-finish-sheet.component'
import { InjuryChip } from '../components/fitness-injury-chip.component'
import { RestBanner } from '../components/fitness-rest-banner.component'
import { planLine } from '../components/fitness-routine-days.component'
import { readNow, useNow } from '../hooks/use-fitness-now.hook'
import { useRestLengths } from '../hooks/use-fitness-rest-lengths.hook'
import { useRestTimer } from '../hooks/use-fitness-rest-timer.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'

/**
 * Phone states where a rest alert would not reach this phone but turning alerts on in Me would
 * help. Not when the server has no keys or the browser can't notify at all: Me can't fix those.
 */
const ALERTS_OFF: readonly PushStatus[] = ['off', 'blocked', 'needs-install']

const Stat = ({ label, value }: { label: string; value: string }) => (
  <Card className="flex flex-1 flex-col rounded-xl p-3">
    <span className="text-xl font-bold tabular-nums">{value}</span>
    <span className="type-caption">{label}</span>
  </Card>
)

/** Workouts, sets and calories so far this week. */
const WeekStats = () => {
  const { data } = useFitnessStore()
  const now = useNow()
  const week = data.workouts.filter((workout) => isThisWeek(workout.startedAt, now))
  const ids = new Set(week.map((workout) => workout.id))
  const sets = data.liftSets.filter((set) => ids.has(set.workoutId)).length
  const kcal = week.reduce((sum, workout) => sum + (workout.calories?.kcal ?? 0), 0)
  return (
    <section aria-label="This week" className="flex gap-2">
      <Stat label="workouts this week" value={String(week.length)} />
      <Stat label="sets" value={String(sets)} />
      <Stat label="kcal" value={kcal.toLocaleString()} />
    </section>
  )
}

/** The routine's next day, ready to start. */
const NextDay = ({ day }: { day: RoutineDay }) => {
  const { data, run } = useFitnessStore()
  const nameOf = (id: string) => data.exercises.find((exercise) => exercise.id === id)
  return (
    <Card as="section" aria-label="Next workout" className="flex flex-col gap-3 rounded-xl p-4">
      <div>
        <p className="type-caption">Up next</p>
        <h2 className="type-heading">{day.name}</h2>
      </div>
      <ul className="flex flex-col gap-2">
        {day.exercises.map((planned) => {
          const exercise = nameOf(planned.exerciseId)
          return (
            <li key={planned.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium">{exercise?.name ?? 'Exercise'}</span>
              <span className="type-caption">{planLine(planned, exercise)}</span>
              {exercise && <InjuryChip exercise={exercise} injuries={data.injuries} />}
            </li>
          )
        })}
      </ul>
      <Button
        size="block"
        onClick={() =>
          void run(
            (app) => app.startWorkout({ name: day.name, routineDayId: day.id }),
            `${day.name} started`,
          )
        }
      >
        <PlayIcon />
        Start {day.name.toLowerCase()}
      </Button>
    </Card>
  )
}

type OpenWorkoutProps = { workout: Workout; onFinished: () => void }

const waitingText = (trouble: SetTrouble | null, count: string) => {
  if (trouble === 'offline')
    return `No signal: ${count} kept on this phone, saved when you are back online.`
  if (trouble === 'signed-out')
    return `You are signed out: ${count} kept on this phone, saved once you sign in.`
  if (trouble === 'refused')
    return `${count} could not be saved and stayed on this phone. Change or delete the set, or try Finish again later.`
  return `Saving ${count}…`
}

/** What Finish says while sets are still on the phone; the line at the top has the details. */
const UNSAVED_COPY: Record<SetTrouble, string> = {
  offline: 'Some sets are still on this phone. Finish once you have signal.',
  'signed-out': 'Some sets are still on this phone. Sign in, then finish.',
  refused: 'A set could not be saved. Change or delete it, then finish.',
}

/** Where the sets stand: saved, still saving, or kept on the phone and why. */
const SaveStatus = () => {
  const { sets } = useFitnessStore()
  if (sets.waiting === 0) return null
  const count = `${sets.waiting} ${sets.waiting === 1 ? 'change' : 'changes'}`
  return (
    <p role="status" className="flex items-center gap-1.5 type-caption">
      {sets.trouble && <CloudOffIcon aria-hidden className="size-4 shrink-0" />}
      <span>
        {waitingText(sets.trouble, count)}
        {sets.trouble === 'signed-out' && (
          <>
            {' '}
            <Link href="/login?next=/fitness" className="font-semibold underline">
              Sign in
            </Link>
          </>
        )}
      </span>
    </p>
  )
}

/**
 * The workout in progress: one exercise open at a time, the others folded to a line (still
 * tappable), and the rest timer between sets. Sets save in the background.
 */
const OpenWorkout = ({ workout, onFinished }: OpenWorkoutProps) => {
  const { data, run, sets, restAlerts } = useFitnessStore()
  const now = useNow()
  const timer = useRestTimer()
  const alertsOff = ALERTS_OFF.includes(usePushStatus('fitness'))
  const rest = useRestLengths()
  const [extraIds, setExtraIds] = useState<string[]>([])
  const [isAdding, setIsAdding] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [restFor, setRestFor] = useState<string | null>(null)
  const [isFinishing, setIsFinishing] = useState(false)
  const [forgotten, setForgotten] = useState<FinishTarget | null>(null)

  const planned = sessionExercises(workout, data.openPlan, data.liftSets, data.workouts)
  const extras = extraIds
    .filter((id) => !planned.some((entry) => entry.exerciseId === id))
    .map((exerciseId) => ({
      exerciseId,
      plan: null,
      done: [],
      last: lastSetsFor(exerciseId, workout.id, data.liftSets, data.workouts),
    }))
  const entries = [...planned, ...extras]
  // The open exercise: the one picked, else the one last logged, else the first.
  const lastLogged = data.liftSets
    .filter((set) => set.workoutId === workout.id)
    .toSorted((a, b) => b.doneAt.getTime() - a.doneAt.getTime())[0]?.exerciseId
  const openId = activeId ?? lastLogged ?? entries[0]?.exerciseId ?? null
  const nameOf = (id: string | null) => data.exercises.find((e) => e.id === id)?.name ?? ''
  const fallbackRest = (exerciseId: string) =>
    entries.find((entry) => entry.exerciseId === exerciseId)?.plan?.restSeconds ??
    DEFAULT_REST_SECONDS

  const startRest = (exerciseId: string, seconds: number) => {
    timer.start(seconds)
    setRestFor(exerciseId)
    restAlerts.schedule({ workoutId: workout.id, exerciseName: nameOf(exerciseId), seconds })
  }
  const changeRest = (seconds: number) => {
    if (!restFor) return
    rest.remember(restFor, seconds)
    timer.setLength(seconds)
    const left = timer.leftIf(seconds)
    if (left < 10) {
      // Too little left for a push to arrive in time: the buzz on screen is enough.
      restAlerts.cancel()
      return
    }
    restAlerts.schedule({ workoutId: workout.id, exerciseName: nameOf(restFor), seconds: left })
  }
  const skipRest = () => {
    timer.stop()
    restAlerts.cancel()
  }

  const saveEnd = async (at?: Date) => {
    const isDone = await run(
      (app) => app.finishWorkout(workout.id, at),
      (finished) =>
        finished.calories
          ? `Workout saved · ${finished.calories.kcal} active kcal`
          : 'Workout saved',
    )
    if (isDone) {
      skipRest()
      onFinished()
    }
  }

  const finish = async (save: () => Promise<void>) => {
    setIsFinishing(true)
    const left = await sets.whenSaved()
    if (left) toast.error(UNSAVED_COPY[left])
    else await save()
    setIsFinishing(false)
  }

  const askOrSave = async () => {
    const tappedAt = readNow()
    if (workoutMinutes(workout, tappedAt) <= LONG_WORKOUT_MINUTES) return saveEnd()
    setForgotten({
      startedAt: workout.startedAt,
      likelyEnd: likelyEnd(workout, data.liftSets, tappedAt),
      now: tappedAt,
    })
  }

  const discard = async () => {
    if (!window.confirm(`Discard ${workout.name} and its sets?`)) return
    sets.dropWorkout(workout.id)
    if (await run((app) => app.deleteWorkout(workout.id), 'Workout discarded')) {
      skipRest()
      onFinished()
    }
  }

  return (
    <section aria-label={workout.name} className="flex flex-col gap-3">
      <div>
        <h2 className="type-heading">{workout.name}</h2>
        <p className="type-caption">Started {workoutMinutes(workout, now)} min ago</p>
        <SaveStatus />
      </div>
      {entries.map((entry) => {
        const exercise = data.exercises.find((e) => e.id === entry.exerciseId)
        if (!exercise) return null
        const restSeconds = rest.lengthFor(exercise.id, fallbackRest(exercise.id))
        return (
          <ExerciseCard
            key={entry.exerciseId}
            workoutId={workout.id}
            entry={entry}
            exercise={exercise}
            injuries={data.injuries}
            restSeconds={restSeconds}
            isCollapsed={entry.exerciseId !== openId}
            onExpand={() => setActiveId(entry.exerciseId)}
            onLogged={(seconds) => {
              setActiveId(exercise.id)
              startRest(exercise.id, seconds)
            }}
          />
        )
      })}
      <Button variant="secondary" size="block" onClick={() => setIsAdding(true)}>
        <PlusIcon />
        Add exercise
      </Button>
      <Button size="block" disabled={isFinishing} onClick={() => void finish(askOrSave)}>
        Finish workout
      </Button>
      <Button variant="ghost" onClick={discard}>
        Discard workout
      </Button>
      <AddExerciseSheet
        open={isAdding}
        excludeIds={entries.map((entry) => entry.exerciseId)}
        onPick={(exercise: Exercise) => {
          setExtraIds((ids) => [...ids, exercise.id])
          setActiveId(exercise.id)
        }}
        onClose={() => setIsAdding(false)}
      />
      <FinishSheet
        target={forgotten}
        isSaving={isFinishing}
        onFinish={(at) => void finish(() => saveEnd(at))}
        onClose={() => setForgotten(null)}
      />
      <RestBanner
        timer={timer}
        exerciseName={nameOf(restFor)}
        onLength={changeRest}
        onSkip={skipRest}
        alertsOff={alertsOff}
      />
    </section>
  )
}

/** Today: the workout in progress, or the next one to start, and cardio to log. */
export const FitnessTodayScreen = () => {
  const { data, run } = useFitnessStore()
  const now = useNow()
  const [isLoggingCardio, setIsLoggingCardio] = useState(false)
  const [isAskingCoach, setIsAskingCoach] = useState(false)
  const [finishedCount, setFinishedCount] = useState(0)
  const open = data.workouts.find(isOpenWorkout) ?? null
  const next = data.routine ? nextRoutineDay(data.routine, data.workouts) : null

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="type-title">Today</h1>
        {data.routine && (
          <p className="type-caption">
            {data.routine.name} · Week {routineWeek(data.routine, now)}
          </p>
        )}
      </header>
      <WeekStats />
      {open ? (
        <OpenWorkout
          key={`${open.id}-${finishedCount}`}
          workout={open}
          onFinished={() => setFinishedCount((count) => count + 1)}
        />
      ) : (
        <>
          <BodyCheckCard />
          {next && <NextDay day={next} />}
          <Button variant="secondary" size="block" onClick={() => setIsAskingCoach(true)}>
            <SparklesIcon />
            Ask the coach for today
          </Button>
          <Button
            variant={next ? 'secondary' : 'primary'}
            size="block"
            onClick={() =>
              void run(
                (app) => app.startWorkout({ name: 'Workout', routineDayId: null }),
                'Workout started',
              )
            }
          >
            <PlayIcon />
            Start an empty workout
          </Button>
        </>
      )}
      <Button variant="secondary" size="block" onClick={() => setIsLoggingCardio(true)}>
        <HeartPulseIcon />
        Log cardio
      </Button>
      <CoachTodaySheet open={isAskingCoach} onOpenChange={setIsAskingCoach} />
      <CardioSheet open={isLoggingCardio} onClose={() => setIsLoggingCardio(false)} />
    </div>
  )
}
