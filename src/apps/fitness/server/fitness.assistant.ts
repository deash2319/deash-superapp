import 'server-only'
import type { AssistantContext, AssistantSource } from '@/lib/assistant/assistant.types'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { wallClockIn } from '@/lib/time-zone/wall-clock'
import { getOverview, type FitnessOverview } from '../application/fitness-get-overview.use-case'
import {
  CARDIO_ACTIVITIES,
  CARDIO_INTENSITY_LABELS,
  ROUTINE_GOALS,
} from '../domain/fitness.constants'
import { latestBodyWeight } from '../domain/fitness-body-weight.entity'
import { isBodyweight } from '../domain/fitness-exercise.entity'
import { isActiveInjury } from '../domain/fitness-injury.entity'
import { describeSets } from '../domain/fitness-progression.entity'
import { estimateOneRepMax, latestMaxes } from '../domain/fitness-rep-max.entity'
import { topSet, workoutMinutes, type LiftSet } from '../domain/fitness-workout.entity'
import { createSupabaseFitnessRepositories } from '../infrastructure/fitness-rows.supabase-repository'

const DAY_MS = 86_400_000
/** How far back the recent read looks, and how many workouts it lists at most per person. */
export const RECENT_DAYS = 14
export const RECENT_WORKOUTS = 12
/** Best lifts listed per person, most recently trained first. */
export const BEST_LIFTS = 15

/** The asker's training and the other person's, each with their name; null without a partner. */
export type BothOverviews = {
  own: FitnessOverview
  other: { name: string; overview: FitnessOverview } | null
}

/**
 * Both people's training, read as the person asking so row-level security decides what the
 * assistant sees (ADR-0013: the household reads both people's rows). Read only.
 */
const loadBoth = async (): Promise<BothOverviews> => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error(`fitness: ask read failed: ${viewer.error}`)
  const { client, householdId, userId } = viewer.value
  const overviewOf = (personId: string) =>
    getOverview({
      // Lists read the rows of the id they are given, so each person gets repositories of their own.
      ...createSupabaseFitnessRepositories(client, { householdId, userId: personId }),
      personId,
      newId: () => crypto.randomUUID(),
      now: () => new Date(),
    })()
  const hub = await getHubContext()
  const partner = hub?.members.find((member) => member.id !== userId) ?? null
  const [own, other] = await Promise.all([
    overviewOf(userId),
    partner ? overviewOf(partner.id) : Promise.resolve(null),
  ])
  return {
    own,
    other: partner && other ? { name: partner.name || 'Partner', overview: other } : null,
  }
}

/**
 * One summary for each person: `asker` is the person asking; `otherPerson` is the other
 * household member's training with their name, or null when there is nobody else.
 */
export const forBoth = <T>(
  { own, other }: BothOverviews,
  summarise: (o: FitnessOverview) => T,
) => ({
  asker: summarise(own),
  otherPerson: other ? { name: other.name, ...summarise(other.overview) } : null,
})

const dayIn = (instant: Date, timeZone: string) => wallClockIn(timeZone, instant).slice(0, 10)

const exerciseNames = (overview: FitnessOverview) =>
  new Map(overview.exercises.map((exercise) => [exercise.id, exercise.name]))

/** Lift sets grouped by exercise, in the order the exercises were first done. */
const byExercise = (sets: readonly LiftSet[]) => {
  const groups = new Map<string, LiftSet[]>()
  for (const set of [...sets].sort((a, b) => a.doneAt.getTime() - b.doneAt.getTime())) {
    groups.set(set.exerciseId, [...(groups.get(set.exerciseId) ?? []), set])
  }
  return groups
}

/** Exercises whose kilograms are what was added to the body. */
const bodyweightIds = (overview: FitnessOverview) =>
  new Set(overview.exercises.filter(isBodyweight).map((exercise) => exercise.id))

/** Workouts in the last 14 days, newest first, each with its lifts or cardio. No ids or notes. */
export const summariseRecent = (overview: FitnessOverview, { now, timeZone }: AssistantContext) => {
  const names = exerciseNames(overview)
  const bodyweight = bodyweightIds(overview)
  const since = now.getTime() - RECENT_DAYS * DAY_MS
  const recent = overview.workouts.filter((workout) => workout.startedAt.getTime() >= since)
  const weekAgo = now.getTime() - 7 * DAY_MS
  return {
    workoutsLast7Days: recent.filter((workout) => workout.startedAt.getTime() >= weekAgo).length,
    workoutsLast14Days: recent.length,
    lastWorkoutOn: overview.workouts[0] ? dayIn(overview.workouts[0].startedAt, timeZone) : null,
    workouts: recent.slice(0, RECENT_WORKOUTS).map((workout) => {
      const sets = overview.liftSets.filter((set) => set.workoutId === workout.id)
      const cardio = overview.cardioEntries.filter((entry) => entry.workoutId === workout.id)
      return {
        date: dayIn(workout.startedAt, timeZone),
        name: workout.name,
        kind: workout.kind,
        minutes: workoutMinutes(workout, now),
        inProgress: workout.endedAt === null,
        calories: workout.calories?.kcal ?? null,
        lifts: [...byExercise(sets)].map(([exerciseId, done]) => ({
          exercise: names.get(exerciseId) ?? 'Unknown exercise',
          sets: describeSets(done, bodyweight.has(exerciseId)),
        })),
        cardio: cardio.map((entry) => ({
          activity: CARDIO_ACTIVITIES[entry.activity].label,
          minutes: Math.round(entry.durationSeconds / 60),
          km: entry.distanceMeters === null ? null : Math.round(entry.distanceMeters / 100) / 10,
          intensity: entry.intensity ? CARDIO_INTENSITY_LABELS[entry.intensity] : null,
        })),
      }
    }),
  }
}

/** The plan, the best lift per exercise, tested maxes, body weight and current injuries. */
export const summariseProgress = (overview: FitnessOverview, { timeZone }: AssistantContext) => {
  const names = exerciseNames(overview)
  const bodyweight = bodyweightIds(overview)
  const groups = byExercise(overview.liftSets)
  const bestLifts = [...groups]
    .map(([exerciseId, sets]) => ({ exerciseId, best: topSet(sets), last: sets.at(-1) }))
    .sort((a, b) => (b.last?.doneAt.getTime() ?? 0) - (a.last?.doneAt.getTime() ?? 0))
    .slice(0, BEST_LIFTS)
    .flatMap(({ exerciseId, best }) =>
      best
        ? [
            {
              exercise: names.get(exerciseId) ?? 'Unknown exercise',
              heaviestKg: best.weightKg,
              reps: best.reps,
              // The kilograms are on top of the body's own weight.
              ...(bodyweight.has(exerciseId) ? { isAddedWeight: true } : {}),
              // A hold such as a plank: its longest time, in seconds.
              ...(best.durationSeconds ? { heldSeconds: best.durationSeconds } : {}),
              on: dayIn(best.doneAt, timeZone),
            },
          ]
        : [],
    )
  const weights = overview.bodyWeights
  const latest = latestBodyWeight(weights)
  const earliest = weights.at(-1) ?? null
  const routine = overview.routine
  return {
    routine: routine
      ? {
          name: routine.name,
          goal: ROUTINE_GOALS[routine.goal],
          daysPerWeek: routine.daysPerWeek,
          startedOn: routine.startedOn,
          days: routine.days.map((day) => day.name),
        }
      : null,
    bestLifts,
    testedMaxes: [...latestMaxes(overview.repMaxes).values()].map((max) => ({
      exercise: names.get(max.exerciseId) ?? 'Unknown exercise',
      reps: max.reps,
      kg: max.weightKg,
      estimatedOneRepMaxKg: Math.round(estimateOneRepMax(max)),
      testedOn: max.testedOn,
    })),
    bodyWeight: latest
      ? {
          latestKg: latest.weightKg,
          latestOn: latest.measuredOn,
          firstLoggedKg: earliest?.weightKg ?? latest.weightKg,
          firstLoggedOn: earliest?.measuredOn ?? latest.measuredOn,
          entries: weights.length,
        }
      : null,
    currentInjuries: overview.injuries
      .filter(isActiveInjury)
      .map(({ area, side, level, startedOn }) => ({ area, side, level, startedOn })),
  }
}

type AppNames = { slug: string; name: string }

/** What the Our Hub assistant may read from Fitness: both people's training, labelled. */
export const createFitnessAssistantSource = ({ slug, name }: AppNames): AssistantSource => ({
  slug,
  name,
  reads: [
    {
      id: 'fitness.recent',
      label: `${name}: last 2 weeks`,
      description:
        'Workouts from the last 14 days for the person asking and for the other person in the ' +
        'household, each labelled: how many workouts in the last 7 and 14 days, the last ' +
        'workout date, and each workout with its date, name, minutes, calories, the sets of ' +
        'each exercise (kg × reps) and any cardio (activity, minutes, km, intensity).',
      run: async (context) =>
        forBoth(await loadBoth(), (overview) => summariseRecent(overview, context)),
    },
    {
      id: 'fitness.progress',
      label: `${name}: plan and progress`,
      description:
        'Training plan and progress for the person asking and for the other person, each ' +
        'labelled: the active routine and its days, the heaviest set logged per exercise with ' +
        'its date, tested rep maxes with an estimated one-rep max, body weight (latest and ' +
        'first logged) and current injuries. Use for personal bests, strength and weight trends.',
      run: async (context) =>
        forBoth(await loadBoth(), (overview) => summariseProgress(overview, context)),
    },
  ],
  suggestions: ['How many times did I train this week?', "What's my heaviest bench press?"],
})
