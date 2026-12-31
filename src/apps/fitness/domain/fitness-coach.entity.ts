import { z } from 'zod'
import {
  BODY_AREAS,
  BODY_PARTS,
  CAREFUL_MAX_PERCENT,
  CARDIO_ACTIVITY_KEYS,
  CARDIO_INTENSITIES,
  DANCE_STYLE_KEYS,
  FEELINGS,
  INJURY_AREA_LABELS,
  INJURY_AREAS,
  INJURY_LEVELS,
  INJURY_SIDES,
  MAX_REPS_FOR_MAX,
  MUSCLE_GROUPS,
  MUSCLES,
  NOTE_MAX_LENGTH,
  SET_EFFORTS,
  WORKOUT_KINDS,
  type CardioActivity,
  type DanceStyle,
  type InjuryArea,
  type Muscle,
} from './fitness.constants'
import { usableFeelings, type BodyEntry } from './fitness-body-entry.entity'
import { effortFromBefore } from './fitness-effort.entity'
import {
  floorToStep,
  isBodyweight,
  isTimed,
  roundToStep,
  type Exercise,
} from './fitness-exercise.entity'
import { injuryLimitFor, isActiveInjury, type Injury } from './fitness-injury.entity'
import { areasLoadedBy, musclesOf } from './fitness-muscle.entity'
import { muscleWork } from './fitness-muscle-work.entity'
import { suggestWeight } from './fitness-progression.entity'
import { estimateOneRepMax, type RepMax } from './fitness-rep-max.entity'
import {
  routineRequestSchema,
  type RoutineDay,
  type RoutineExercise,
} from './fitness-routine.entity'
import {
  kmPerHour,
  workoutMinutes,
  type CardioEntry,
  type LiftSet,
  type Workout,
} from './fitness-workout.entity'

/*
 * What the AI coach sends back. Everything it says is checked here before the app uses it: the
 * coach suggests, the rules below decide.
 */

const text = (max: number) => z.string().trim().min(1).max(max)

export const routineDraftSchema = z.object({
  name: text(60),
  summary: text(600),
  days: z
    .array(
      z.object({
        name: text(40),
        exercises: z
          .array(
            z
              .object({
                /** A key from the exercise list the coach was given. */
                exerciseKey: text(40),
                sets: z.number().int().min(1).max(8),
                repsLow: z.number().int().min(1).max(30),
                repsHigh: z.number().int().min(1).max(30),
                /** Share of the estimated one-rep max to start at; null for body-weight moves. */
                percentOfMax: z.number().min(30).max(100).nullable(),
                restSeconds: z.number().int().min(30).max(300),
                note: z.string().trim().max(NOTE_MAX_LENGTH),
              })
              .refine(({ repsLow, repsHigh }) => repsHigh >= repsLow),
          )
          .min(1)
          .max(10),
      }),
    )
    .min(1)
    .max(7),
})
export type RoutineDraft = z.infer<typeof routineDraftSchema>

export const formTipsSchema = z.object({
  cues: z.array(text(200)).min(1).max(6),
  mistakes: z.array(text(200)).max(5),
  /** How to adapt the lift around the person's injuries; empty when none apply. */
  injuryNotes: z.array(text(200)).max(4),
})
export type FormTips = z.infer<typeof formTipsSchema>

export const calorieEstimateSchema = z.object({
  kcal: z.number().int().min(0).max(5000),
  note: z.string().trim().max(NOTE_MAX_LENGTH),
})
export type CalorieEstimate = z.infer<typeof calorieEstimateSchema>

export type RemovedExercise = { exerciseKey: string; name: string; reason: string }

/** What each lift's weights are worked out from (`threeRepMaxes`), by exercise id. */
export type WorkingMaxes = ReadonlyMap<string, Pick<RepMax, 'reps' | 'weightKg'>>

type DraftContext = {
  /** The lifts the coach was offered, each with the key it goes by (`coachLifts`). */
  exercises: readonly Exercise[]
  maxes: WorkingMaxes
  injuries: readonly Injury[]
  newId: () => string
  /** The last sets of a lift, to carry on from them in a one-off; left out for a new routine. */
  lastSets?: (exerciseId: string) => readonly LiftSet[]
  /** Muscles that feel too sore: their lifts carry on at last time's weight, no heavier. */
  tooSore?: ReadonlySet<Muscle>
}

const percentFor = (asked: number | null, isCareful: boolean) =>
  asked !== null && isCareful ? Math.min(asked, CAREFUL_MAX_PERCENT) : asked

/**
 * Turns the coach's draft into routine days. Exercises it made up, and any that load an area the
 * person marked "avoid", are dropped; "careful" areas get a lighter cap and a note. Starting
 * weights come from the person's own maxes, or from last time's sets when given, never from the
 * coach.
 */
export const applyRoutineDraft = (draft: RoutineDraft, context: DraftContext) => {
  const byKey = new Map(context.exercises.flatMap((e) => (e.libraryKey ? [[e.libraryKey, e]] : [])))
  const removed: RemovedExercise[] = []

  const toExercise = (
    planned: RoutineDraft['days'][number]['exercises'][number],
  ): RoutineExercise | null => {
    const exercise = byKey.get(planned.exerciseKey)
    if (!exercise) {
      removed.push({
        exerciseKey: planned.exerciseKey,
        name: planned.exerciseKey,
        reason: 'not in your exercise list',
      })
      return null
    }
    const limit = injuryLimitFor(exercise, context.injuries)
    const areas = limit?.areas.map((area) => INJURY_AREA_LABELS[area].toLowerCase()).join(', ')
    if (limit?.level === 'avoid') {
      removed.push({
        exerciseKey: planned.exerciseKey,
        name: exercise.name,
        reason: `loads your ${areas}`,
      })
      return null
    }
    const max = context.maxes.get(exercise.id)
    const percent = percentFor(planned.percentOfMax, limit?.level === 'careful')
    const rawKg = max && percent !== null ? (estimateOneRepMax(max) * percent) / 100 : null
    // A careful lift rounds down, so the cap is never passed by rounding.
    const startKg =
      rawKg === null
        ? null
        : limit
          ? floorToStep(rawKg, exercise.stepKg)
          : roundToStep(rawKg, exercise.stepKg)
    const last = context.lastSets?.(exercise.id) ?? []
    const isKnown = last.length > 0
    const isSore = musclesOf(exercise).main.some((muscle) => context.tooSore?.has(muscle))
    const hold = limit ? 'injury' : isSore ? 'sore' : null
    // No weight at all reads better than "0 kg" for a bodyweight lift done without any.
    const targetKg = isKnown
      ? suggestWeight(last, { ...planned, targetKg: startKg }, exercise.stepKg, hold).weightKg ||
        null
      : startKg
    const advice = targetKg === null ? 'Go easy' : isKnown ? 'No heavier than this' : 'Go lighter'
    const carefulNote = limit ? `${advice}: your ${areas} is marked careful.` : ''
    return {
      id: context.newId(),
      exerciseId: exercise.id,
      sets: planned.sets,
      repsLow: planned.repsLow,
      repsHigh: planned.repsHigh,
      targetKg,
      restSeconds: planned.restSeconds,
      note: [carefulNote, planned.note].filter(Boolean).join(' ').slice(0, NOTE_MAX_LENGTH),
    }
  }

  const days: RoutineDay[] = draft.days
    .map((day) => ({
      id: context.newId(),
      name: day.name,
      exercises: day.exercises.map(toExercise).filter((e): e is RoutineExercise => e !== null),
    }))
    .filter((day) => day.exercises.length > 0)

  return { days, removed }
}

/*
 * What the coach is sent. Free-tier Gemini may keep what it is sent, so each ask holds only what
 * the answer needs: an injury is its area, side and level, never the person's note about it.
 */

const coachInjurySchema = z.object({
  area: z.enum(INJURY_AREAS),
  side: z.enum(INJURY_SIDES),
  level: z.enum(INJURY_LEVELS),
})
export type CoachInjury = z.infer<typeof coachInjurySchema>

const loadedAreasSchema = z.array(z.enum(BODY_AREAS)).max(BODY_AREAS.length)

/** How the body feels and what it did lately, by muscle. Hints for the coach, never measurements. */
export const bodyAskSchema = z.object({
  /** Sets of the last seven days by the muscle they mainly work, and whether a weight went up. */
  trained: z
    .array(
      z.object({
        muscle: z.enum(MUSCLES),
        sets: z.number().int().min(1),
        weightWentUp: z.boolean(),
      }),
    )
    .max(MUSCLES.length),
  /** The latest check-in; null when there is none recent, or the person kept it to themselves. */
  feelings: z
    .object({
      daysAgo: z.number().int().min(0),
      marks: z
        .array(
          z.object({
            part: z.enum(BODY_PARTS),
            side: z.enum(INJURY_SIDES),
            feeling: z.enum(FEELINGS),
          }),
        )
        .max(44),
    })
    .nullable(),
})
export type BodyAsk = z.infer<typeof bodyAskSchema>

export const routineAskSchema = z.object({
  request: routineRequestSchema.omit({ sendFeelings: true }),
  lifts: z
    .array(
      z.object({
        exerciseKey: text(40),
        name: text(60),
        muscleGroup: z.enum(MUSCLE_GROUPS),
        loadedAreas: loadedAreasSchema,
        /** On the household's list; the rest of the library is new to them. */
        known: z.boolean(),
        /** Held for time, so planned in sets with the reps ignored. */
        isHold: z.boolean(),
        /** About three reps, from recent sets or a tested max; null when there is nothing. */
        max: z
          .object({
            reps: z.number().int().min(1).max(MAX_REPS_FOR_MAX),
            weightKg: z.number().positive().max(500),
          })
          .nullable(),
      }),
    )
    .min(1)
    .max(300),
  injuries: z.array(coachInjurySchema).max(20),
  body: bodyAskSchema,
})
export type RoutineAsk = z.infer<typeof routineAskSchema>

export const formTipsAskSchema = z.object({
  exerciseName: text(60),
  loadedAreas: loadedAreasSchema,
  injuries: z.array(coachInjurySchema).max(20),
})
export type FormTipsAsk = z.infer<typeof formTipsAskSchema>

const calorieSetSchema = z.object({
  kg: z.number().min(0).max(500),
  reps: z.number().int().min(0).max(100),
  heldSeconds: z.number().int().min(1).nullable(),
  effort: z.enum(SET_EFFORTS).nullable(),
  /** Said for this set, or taken from a set like it before. */
  effortFrom: z.enum(['said', 'last time']).nullable(),
  /** Since the set before it, of any lift; null for the first. */
  minutesSinceLastSet: z.number().min(0).nullable(),
})

export const calorieAskSchema = z.object({
  kind: z.enum(WORKOUT_KINDS),
  minutes: z.number().int().min(1).max(600),
  bodyWeightKg: z.number().positive().max(400).nullable(),
  lifts: z
    .array(
      z.object({
        name: text(60),
        /** The body is the load, and each set's kg is what was added to it. */
        isBodyweight: z.boolean(),
        /** In the order they were done, so lighter early ones read as warm-ups. */
        sets: z.array(calorieSetSchema).min(1).max(50),
      }),
    )
    .max(30),
  cardio: z
    .array(
      z.object({
        activity: z.enum(CARDIO_ACTIVITY_KEYS as [CardioActivity, ...CardioActivity[]]),
        durationSeconds: z.number().int().min(60).max(86_400),
        distanceMeters: z.number().int().positive().max(500_000).nullable(),
        kmPerHour: z.number().min(0).nullable(),
        avgHeartRate: z.number().int().min(30).max(240).nullable(),
        intensity: z.enum(CARDIO_INTENSITIES).nullable(),
        danceStyle: z.enum(DANCE_STYLE_KEYS as [DanceStyle, ...DanceStyle[]]).nullable(),
        /** Share of a session that stops and starts spent dancing or moving, 10 to 100. */
        activePercent: z.number().int().min(1).max(100).nullable(),
      }),
    )
    .max(10),
})
export type CalorieAsk = z.infer<typeof calorieAskSchema>

/** Current injuries as the coach sees them, limited to `areas` when given. */
export const coachInjuries = (
  injuries: readonly Injury[],
  areas?: readonly InjuryArea[],
): CoachInjury[] =>
  injuries
    .filter((injury) => isActiveInjury(injury) && (!areas || areas.includes(injury.area)))
    .map(({ area, side, level }) => ({ area, side, level }))

/** What the coach is told about the body: training by muscle, and feelings unless kept back. */
export const bodyAsk = ({
  today,
  bodyEntries,
  sendFeelings,
  ...training
}: Parameters<typeof muscleWork>[0] & {
  /** YYYY-MM-DD */
  today: string
  bodyEntries: readonly BodyEntry[]
  sendFeelings: boolean
}): BodyAsk => {
  const usable = sendFeelings ? usableFeelings(bodyEntries, today) : null
  return {
    trained: [...muscleWork(training, today)]
      .filter(([, work]) => work.sets > 0)
      .map(([muscle, work]) => ({ muscle, sets: work.sets, weightWentUp: work.wentUp }))
      .toSorted((a, b) => b.sets - a.sets),
    feelings: usable && { daysAgo: usable.daysAgo, marks: usable.entry.marks },
  }
}

/** The routine ask: the lifts the coach may use, each with its max, and the injuries. */
export const routineAsk = (
  request: RoutineAsk['request'],
  lifts: readonly Exercise[],
  maxes: WorkingMaxes,
  injuries: readonly Injury[],
  /** Ids of the lifts already on the household's list. */
  knownIds: ReadonlySet<string>,
  body: BodyAsk,
): RoutineAsk => ({
  request,
  lifts: liftsFor(lifts, maxes, knownIds),
  injuries: coachInjuries(injuries),
  body,
})

/** The lifts as the coach is told about them. */
export const liftsFor = (
  lifts: readonly Exercise[],
  maxes: WorkingMaxes,
  knownIds: ReadonlySet<string>,
): RoutineAsk['lifts'] =>
  lifts.flatMap((lift) =>
    lift.libraryKey
      ? [
          {
            exerciseKey: lift.libraryKey,
            name: lift.name,
            muscleGroup: lift.muscleGroup,
            loadedAreas: lift.loadedAreas,
            known: knownIds.has(lift.id),
            isHold: isTimed(lift),
            max: maxes.get(lift.id) ?? null,
          },
        ]
      : [],
  )

/** The form-tips ask: the lift and only the injuries in the areas it loads. */
export const formTipsAsk = (exercise: Exercise, injuries: readonly Injury[]): FormTipsAsk => ({
  exerciseName: exercise.name,
  loadedAreas: exercise.loadedAreas,
  injuries: coachInjuries(injuries, areasLoadedBy(exercise)),
})

/** The calorie ask: the workout's length, body weight, and every set or cardio session done. */
export const calorieAsk = ({
  workout,
  sets,
  history = [],
  cardio,
  exercises,
  bodyWeightKg,
  now,
}: {
  workout: Workout
  sets: readonly LiftSet[]
  /** The person's sets of other workouts, for the effort of sets left blank. */
  history?: readonly LiftSet[]
  cardio: readonly CardioEntry[]
  exercises: readonly Exercise[]
  bodyWeightKg: number | null
  now: Date
}): CalorieAsk => {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  const ordered = sets.toSorted((a, b) => a.doneAt.getTime() - b.doneAt.getTime())
  const lifts = new Map<string, CalorieAsk['lifts'][number]>()
  for (const [index, set] of ordered.entries()) {
    const exercise = byId.get(set.exerciseId)
    const lift = lifts.get(set.exerciseId) ?? {
      name: exercise?.name ?? 'Lift',
      isBodyweight: exercise ? isBodyweight(exercise) : false,
      sets: [],
    }
    const before = set.effort ? null : effortFromBefore(set, [...history, ...sets])
    const previous = ordered[index - 1]
    lift.sets.push({
      kg: set.weightKg,
      reps: set.reps,
      heldSeconds: set.durationSeconds ?? null,
      effort: set.effort ?? before,
      effortFrom: set.effort ? 'said' : before ? 'last time' : null,
      minutesSinceLastSet: previous
        ? Math.round((set.doneAt.getTime() - previous.doneAt.getTime()) / 6000) / 10
        : null,
    })
    lifts.set(set.exerciseId, lift)
  }
  return {
    kind: workout.kind,
    minutes: Math.max(1, workoutMinutes(workout, now)),
    bodyWeightKg,
    lifts: [...lifts.values()],
    cardio: cardio.map((entry) => {
      const speed = kmPerHour(entry)
      return {
        activity: entry.activity,
        durationSeconds: entry.durationSeconds,
        distanceMeters: entry.distanceMeters,
        kmPerHour: speed === null ? null : Math.round(speed * 10) / 10,
        avgHeartRate: entry.avgHeartRate,
        intensity: entry.intensity ?? null,
        danceStyle: entry.danceStyle ?? null,
        activePercent: entry.activePercent ?? null,
      }
    }),
  }
}
