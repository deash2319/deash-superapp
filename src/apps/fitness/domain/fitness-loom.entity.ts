import {
  BODY_AREAS,
  CAREFUL_MAX_PERCENT,
  DEFAULT_REST_SECONDS,
  INJURY_AREA_LABELS,
  type ExerciseCategory,
  type Muscle,
  type MuscleGroup,
  type RoutineGoal,
} from './fitness.constants'
import { threeRepMaxes } from './fitness-bests.entity'
import { shortDay, toDayKey } from './fitness-day.entity'
import {
  floorToStep,
  isBodyweight,
  isTimed,
  timesDone,
  type Exercise,
} from './fitness-exercise.entity'
import { injuryLimitFor, type Injury } from './fitness-injury.entity'
import { musclesOf } from './fitness-muscle.entity'
import { suggestWeight } from './fitness-progression.entity'
import { estimateOneRepMax, type RepMax } from './fitness-rep-max.entity'
import type { Routine, RoutineDay, RoutineExercise } from './fitness-routine.entity'
import { lastSetsFor } from './fitness-session.entity'
import type { LiftSet, Workout } from './fitness-workout.entity'

/*
 * Planning a week by hand on a laptop: a bank of lifts, a week of days, and a thread from each lift
 * to where it goes. Weights follow the same rule as the phone's cards (`suggestWeight`), so a plan
 * and the gym never disagree.
 */

/** What the plan is worked out from. */
export type LoomContext = {
  exercises: readonly Exercise[]
  workouts: readonly Workout[]
  /** Only the person's own. */
  sets: readonly LiftSet[]
  maxes: readonly RepMax[]
  injuries: readonly Injury[]
  tooSore: ReadonlySet<Muscle>
  /** For the reps of a lift that is in it. */
  routine: Routine | null
  goal: RoutineGoal
}

/** Heavier than last time, the same, lighter, or never done before. */
export type ThreadKind = 'up' | 'same' | 'down' | 'new'

export type Placement = {
  kind: ThreadKind
  /** Kilograms against last time; null when there is nothing to compare. */
  change: number | null
  why: string
}

const areaNames = (areas: readonly (keyof typeof INJURY_AREA_LABELS)[]) =>
  areas.map((area) => INJURY_AREA_LABELS[area].toLowerCase()).join(' and ')

/** "loads your ankle" for a joint or the back, "works your calf" for a muscle. */
export const avoidReason = (exercise: Exercise, injuries: readonly Injury[]) => {
  const limit = injuryLimitFor(exercise, injuries)
  if (limit?.level !== 'avoid') return null
  const isJoint = limit.areas.some((area) => (BODY_AREAS as readonly string[]).includes(area))
  return `${isJoint ? 'loads' : 'works'} your ${areaNames(limit.areas)}`
}

const REPS_FOR_GOAL: Record<RoutineGoal, [low: number, high: number]> = {
  strength: [4, 6],
  muscle: [8, 12],
  general: [8, 15],
}

/** The reps for a lift: its own in the current routine, else around what was done last time. */
const repsFor = (exercise: Exercise, last: readonly LiftSet[], { routine, goal }: LoomContext) => {
  if (isTimed(exercise)) return [1, 1] as const
  const planned = routine?.days
    .flatMap((day) => day.exercises)
    .find((one) => one.exerciseId === exercise.id)
  if (planned) return [planned.repsLow, planned.repsHigh] as const
  const most = Math.max(0, ...last.map((set) => set.reps))
  if (most > 0) return [Math.max(1, most - 2), most] as const
  return REPS_FOR_GOAL[goal]
}

/** The weight that leaves `reps` reps possible, from a max, rounded down. */
const weightFromMax = (max: RepMax, reps: number, exercise: Exercise, isCareful: boolean) => {
  const oneRep = estimateOneRepMax(max)
  const forReps = oneRep / estimateOneRepMax({ reps, weightKg: 1 })
  const cap = isCareful ? (oneRep * CAREFUL_MAX_PERCENT) / 100 : Infinity
  return floorToStep(Math.min(forReps, cap), exercise.stepKg) || null
}

const newestMax = (exercise: Exercise, maxes: readonly RepMax[]) =>
  maxes
    .filter((max) => max.exerciseId === exercise.id)
    .toSorted((a, b) => b.testedOn.localeCompare(a.testedOn))[0] ?? null

/**
 * Gives a planned lift its weight, and says how that compares with last time. The sets, reps and
 * rest are kept. An "avoid" lift someone picks anyway gets no weight, only "start light".
 */
export const weigh = (
  planned: RoutineExercise,
  exercise: Exercise,
  context: LoomContext,
): { planned: RoutineExercise; placement: Placement } => {
  const last = lastSetsFor(exercise.id, null, context.sets, context.workouts)
  const limit = injuryLimitFor(exercise, context.injuries)
  const areas = limit ? areaNames(limit.areas) : ''
  const done = (targetKg: number | null, placement: Placement) => ({
    planned: { ...planned, targetKg },
    placement,
  })
  if (limit?.level === 'avoid') {
    const kind = last.length > 0 ? 'down' : 'new'
    return done(null, {
      kind,
      change: null,
      why: `It ${avoidReason(exercise, context.injuries)}, so start light.`,
    })
  }
  if (last.length === 0) {
    const max = newestMax(exercise, context.maxes)
    const isPlain = isBodyweight(exercise) || isTimed(exercise)
    const targetKg =
      max && !isPlain ? weightFromMax(max, planned.repsHigh, exercise, limit !== null) : null
    return done(targetKg, {
      kind: 'new',
      change: null,
      why: targetKg
        ? 'You haven’t logged this yet. The weight is worked out from your 3-rep max.'
        : 'You haven’t done this yet, so start light.',
    })
  }
  if (isTimed(exercise)) {
    return done(null, { kind: 'same', change: 0, why: 'Hold it as long as last time, or longer.' })
  }
  const isSore = musclesOf(exercise).main.some((muscle) => context.tooSore.has(muscle))
  const hold = limit ? 'injury' : isSore ? 'sore' : null
  const suggestion = suggestWeight(last, { ...planned, targetKg: null }, exercise.stepKg, hold)
  const before = Math.max(...last.map((set) => set.weightKg))
  const weightKg = suggestion.weightKg ?? before
  const change = Math.round((weightKg - before) * 100) / 100
  const atTop = last.filter((set) => set.weightKg === before)
  const reasons = {
    up: `You did ${planned.repsHigh} reps in every set last time.`,
    same:
      atTop.length < planned.sets
        ? `You did ${atTop.length} ${atTop.length === 1 ? 'set' : 'sets'} at this weight last time, so do all ${planned.sets} first.`
        : `Not every set reached ${planned.repsHigh} reps last time.`,
    first: 'You haven’t done this yet, so start light.',
    injury: `Kept the same, to go easy on your ${areas}.`,
    sore: 'Kept the same, because this muscle feels too sore.',
    'more-reps': 'Lighter, because this asks for many more reps than last time.',
  } as const
  return done(weightKg || null, {
    kind: change > 0 ? 'up' : change < 0 ? 'down' : 'same',
    change,
    why: reasons[suggestion.reason],
  })
}

/** Puts a lift where another was: the place, its sets and rest stay; reps come from the new lift. */
export const swapIn = (
  place: Pick<RoutineExercise, 'id' | 'sets' | 'restSeconds'>,
  exercise: Exercise,
  context: LoomContext,
): RoutineExercise => {
  const last = lastSetsFor(exercise.id, null, context.sets, context.workouts)
  const [repsLow, repsHigh] = repsFor(exercise, last, context)
  const planned: RoutineExercise = {
    id: place.id,
    exerciseId: exercise.id,
    sets: place.sets,
    repsLow,
    repsHigh,
    targetKg: null,
    restSeconds: place.restSeconds,
    note: '',
  }
  return weigh(planned, exercise, context).planned
}

const SETS_FOR_ADDED = 3

/** A lift added to a day from the bank. */
export const addIn = (id: string, exercise: Exercise, context: LoomContext) =>
  swapIn({ id, sets: SETS_FOR_ADDED, restSeconds: DEFAULT_REST_SECONDS }, exercise, context)

/** The same days with every weight worked out again, as the bank would give it. */
export const weighAll = (days: readonly RoutineDay[], context: LoomContext): RoutineDay[] =>
  days.map((day) => ({
    ...day,
    exercises: day.exercises.map((planned) => {
      const exercise = context.exercises.find((one) => one.id === planned.exerciseId)
      return exercise ? weigh(planned, exercise, context).planned : planned
    }),
  }))

export type BankLift = {
  exercise: Exercise
  /** About the person's 3-rep max; null for bodyweight, holds and lifts with nothing to go on. */
  threeRepKg: number | null
  /** "Last time 50 kg × 8, 8, 7 on 21 Dec" pieces. */
  lastDay: string | null
  lastSets: LiftSet[]
  /** Why it is best left alone, such as "loads your ankle". */
  avoid: string | null
}

export type Bank = {
  groups: { category: ExerciseCategory; lifts: BankLift[] }[]
  /** In the week but never done. */
  fresh: BankLift[]
  /** Everything else that could be picked, folded away at first. */
  rest: BankLift[]
}

const CATEGORY_ORDER: ExerciseCategory[] = ['push', 'pull', 'legs', 'core']

/** The lifts to plan from: the ones done, most often first, then what is new in the week. */
export const bankFor = (days: readonly RoutineDay[], context: LoomContext): Bank => {
  const counts = timesDone(context.sets)
  const maxes = threeRepMaxes(context.exercises, context.sets, context.maxes)
  const inWeek = new Set(days.flatMap((day) => day.exercises.map((one) => one.exerciseId)))
  const toLift = (exercise: Exercise): BankLift => {
    const lastSets = lastSetsFor(exercise.id, null, context.sets, context.workouts)
    const workout = context.workouts.find((one) => one.id === lastSets[0]?.workoutId)
    return {
      exercise,
      threeRepKg: maxes.get(exercise.id)?.weightKg ?? null,
      lastDay: workout ? shortDay(toDayKey(workout.startedAt)) : null,
      lastSets,
      avoid: avoidReason(exercise, context.injuries),
    }
  }
  const byUse = (a: Exercise, b: Exercise) =>
    (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name)
  const isUsual = (exercise: Exercise) => (counts.get(exercise.id) ?? 0) > 0
  const usual = context.exercises.filter(isUsual).toSorted(byUse)
  const others = context.exercises.filter((exercise) => !isUsual(exercise)).toSorted(byUse)
  return {
    groups: CATEGORY_ORDER.map((category) => ({
      category,
      lifts: usual.filter((exercise) => exercise.category === category).map(toLift),
    })).filter(({ lifts }) => lifts.length > 0),
    fresh: others.filter((exercise) => inWeek.has(exercise.id)).map(toLift),
    rest: others.filter((exercise) => !inWeek.has(exercise.id)).map(toLift),
  }
}

/** Seconds a set takes besides its rest, and minutes to get going. */
const SET_SECONDS = 40
const WARM_UP_MINUTES = 5

/** About how long a day takes. */
export const dayMinutes = ({ exercises }: Pick<RoutineDay, 'exercises'>) =>
  exercises.length === 0
    ? 0
    : WARM_UP_MINUTES +
      Math.round(
        exercises.reduce((sum, one) => sum + one.sets * (SET_SECONDS + one.restSeconds), 0) / 60,
      )

/** Sets a week for each muscle group a routine trains. */
export const weeklySets = (
  { days, daysPerWeek }: Pick<Routine, 'days' | 'daysPerWeek'>,
  exercises: readonly Exercise[],
): ReadonlyMap<MuscleGroup, number> => {
  const totals = new Map<MuscleGroup, number>()
  for (const planned of days.flatMap((day) => day.exercises)) {
    const group = exercises.find((one) => one.id === planned.exerciseId)?.muscleGroup
    if (group) totals.set(group, (totals.get(group) ?? 0) + planned.sets)
  }
  // Three days a week through two different days trains each of them one and a half times.
  const rounds = days.length === 0 ? 0 : daysPerWeek / days.length
  return new Map([...totals].map(([group, sets]) => [group, Math.round(sets * rounds)]))
}

/** The Monday after a day, YYYY-MM-DD: when a new week's plan starts. */
export const nextMonday = (now: Date) => {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  monday.setDate(monday.getDate() + (7 - ((monday.getDay() + 6) % 7)))
  return toDayKey(monday)
}

/** Words that name a body area someone may want to protect, for asking before the coach is. */
const AREA_WORDS: Record<(typeof BODY_AREAS)[number], RegExp> = {
  neck: /\bneck\b/i,
  shoulder: /\b(shoulders?|rotator cuff)\b/i,
  upper_back: /\bupper back\b/i,
  lower_back:
    /\b(lower back|back(?= (pain|injury|rehab|hurts))|(?<=rehab (my|the) )back|spine|disc)\b/i,
  elbow: /\b(elbows?|tennis elbow)\b/i,
  wrist: /\bwrists?\b/i,
  hip: /\bhips?\b/i,
  knee: /\bknees?\b/i,
  ankle: /\bankles?\b/i,
}
const TROUBLE =
  /\b(rehab|injur\w*|hurts?|pain\w*|sore|strain\w*|sprain\w*|recover\w*|careful|protect|easy on|ache\w*|bad)\b/i

/**
 * A body area a request talks about protecting that isn't recorded as an injury, so the app can
 * ask how to treat it: only recorded injuries limit a plan. Plain word matching, never the AI.
 */
export const areaToAskAbout = (note: string, injuries: readonly Injury[]) => {
  if (!TROUBLE.test(note)) return null
  const open = new Set(
    injuries.filter((injury) => injury.healedOn === null).map((injury) => injury.area),
  )
  return BODY_AREAS.find((area) => AREA_WORDS[area].test(note) && !open.has(area)) ?? null
}
