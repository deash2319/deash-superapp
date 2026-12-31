import {
  BODY_AREAS,
  MUSCLES,
  type BodyArea,
  type BodyPart,
  type CardioActivity,
  type InjuryArea,
  type Muscle,
  type MuscleGroup,
} from './fitness.constants'
import { isLibraryKey, type Exercise, type LibraryKey } from './fitness-exercise.entity'

/** The muscles a lift mainly works, and the ones that help. */
export type MusclesWorked = { main: readonly Muscle[]; helps: readonly Muscle[] }

/** Every library lift. A new one needs a line here: the types say so when it is missing. */
const LIBRARY_MUSCLES: Record<LibraryKey, MusclesWorked> = {
  bench_press: { main: ['chest'], helps: ['triceps', 'shoulders'] },
  incline_db_press: { main: ['chest'], helps: ['shoulders', 'triceps'] },
  overhead_press: { main: ['shoulders'], helps: ['triceps', 'traps'] },
  push_up: { main: ['chest'], helps: ['triceps', 'shoulders', 'abs'] },
  dip: { main: ['triceps', 'chest'], helps: ['shoulders'] },
  lateral_raise: { main: ['shoulders'], helps: ['traps'] },
  triceps_pushdown: { main: ['triceps'], helps: [] },
  pull_up: { main: ['upper_back'], helps: ['biceps', 'forearms'] },
  lat_pulldown: { main: ['upper_back'], helps: ['biceps', 'forearms'] },
  barbell_row: { main: ['upper_back'], helps: ['biceps', 'traps', 'forearms', 'lower_back'] },
  cable_row: { main: ['upper_back'], helps: ['biceps', 'traps', 'forearms'] },
  face_pull: { main: ['shoulders'], helps: ['traps', 'upper_back'] },
  biceps_curl: { main: ['biceps'], helps: ['forearms'] },
  squat: { main: ['quads'], helps: ['glutes', 'inner_thighs', 'lower_back'] },
  goblet_squat: { main: ['quads'], helps: ['glutes', 'inner_thighs', 'abs'] },
  leg_press: { main: ['quads'], helps: ['glutes', 'inner_thighs'] },
  romanian_deadlift: { main: ['hamstrings'], helps: ['glutes', 'lower_back'] },
  deadlift: {
    main: ['glutes', 'hamstrings', 'lower_back'],
    helps: ['quads', 'traps', 'upper_back', 'forearms'],
  },
  lunge: { main: ['quads', 'glutes'], helps: ['hamstrings', 'inner_thighs'] },
  hip_thrust: { main: ['glutes'], helps: ['hamstrings'] },
  leg_curl: { main: ['hamstrings'], helps: ['calves'] },
  calf_raise: { main: ['calves'], helps: [] },
  plank: { main: ['abs'], helps: ['side_abs', 'shoulders'] },
  side_plank: { main: ['side_abs'], helps: ['abs', 'shoulders'] },
  wall_sit: { main: ['quads'], helps: ['glutes'] },
  dead_hang: { main: ['forearms'], helps: ['upper_back', 'shoulders'] },
  dead_bug: { main: ['abs'], helps: ['side_abs'] },
  incline_bench_press: { main: ['chest'], helps: ['shoulders', 'triceps'] },
  db_bench_press: { main: ['chest'], helps: ['triceps', 'shoulders'] },
  chest_press_machine: { main: ['chest'], helps: ['triceps', 'shoulders'] },
  pec_deck: { main: ['chest'], helps: ['shoulders'] },
  cable_fly: { main: ['chest'], helps: ['shoulders'] },
  chin_up: { main: ['upper_back', 'biceps'], helps: ['forearms'] },
  t_bar_row: { main: ['upper_back'], helps: ['biceps', 'traps', 'forearms', 'lower_back'] },
  db_row: { main: ['upper_back'], helps: ['biceps', 'traps', 'forearms'] },
  chest_supported_row: { main: ['upper_back'], helps: ['biceps', 'traps', 'forearms'] },
  straight_arm_pulldown: { main: ['upper_back'], helps: ['triceps'] },
  back_extension: { main: ['lower_back'], helps: ['glutes', 'hamstrings'] },
  shrug: { main: ['traps'], helps: ['forearms'] },
  db_shoulder_press: { main: ['shoulders'], helps: ['triceps', 'traps'] },
  shoulder_press_machine: { main: ['shoulders'], helps: ['triceps'] },
  cable_lateral_raise: { main: ['shoulders'], helps: ['traps'] },
  rear_delt_fly: { main: ['shoulders'], helps: ['traps', 'upper_back'] },
  upright_row: { main: ['shoulders', 'traps'], helps: ['biceps', 'forearms'] },
  barbell_curl: { main: ['biceps'], helps: ['forearms'] },
  hammer_curl: { main: ['biceps', 'forearms'], helps: [] },
  preacher_curl: { main: ['biceps'], helps: ['forearms'] },
  cable_curl: { main: ['biceps'], helps: ['forearms'] },
  skull_crusher: { main: ['triceps'], helps: [] },
  overhead_triceps_extension: { main: ['triceps'], helps: [] },
  close_grip_bench_press: { main: ['triceps'], helps: ['chest', 'shoulders'] },
  front_squat: { main: ['quads'], helps: ['glutes', 'upper_back', 'abs'] },
  hack_squat: { main: ['quads'], helps: ['glutes'] },
  leg_extension: { main: ['quads'], helps: [] },
  bulgarian_split_squat: { main: ['quads', 'glutes'], helps: ['hamstrings', 'inner_thighs'] },
  step_up: { main: ['quads', 'glutes'], helps: ['hamstrings', 'calves'] },
  db_romanian_deadlift: { main: ['hamstrings'], helps: ['glutes', 'lower_back'] },
  seated_calf_raise: { main: ['calves'], helps: [] },
  hip_adduction: { main: ['inner_thighs'], helps: [] },
  hip_abduction: { main: ['glutes'], helps: [] },
  glute_bridge: { main: ['glutes'], helps: ['hamstrings'] },
  cable_kickback: { main: ['glutes'], helps: ['hamstrings'] },
  kettlebell_swing: {
    main: ['glutes', 'hamstrings'],
    helps: ['lower_back', 'shoulders', 'forearms'],
  },
  sumo_deadlift: {
    main: ['glutes', 'inner_thighs'],
    helps: ['hamstrings', 'quads', 'lower_back', 'traps', 'forearms'],
  },
  hanging_leg_raise: { main: ['abs'], helps: ['forearms', 'side_abs'] },
  crunch: { main: ['abs'], helps: [] },
  cable_crunch: { main: ['abs'], helps: [] },
  russian_twist: { main: ['side_abs'], helps: ['abs'] },
  ab_wheel: { main: ['abs'], helps: ['shoulders', 'upper_back'] },
  bird_dog: { main: ['abs', 'lower_back'], helps: ['glutes'] },
  pallof_press: { main: ['side_abs'], helps: ['abs'] },
}

/** For a lift the household added itself, all that is known is its muscle group. */
const GROUP_MUSCLES: Record<MuscleGroup, MusclesWorked> = {
  chest: { main: ['chest'], helps: ['triceps', 'shoulders'] },
  back: { main: ['upper_back'], helps: ['biceps'] },
  shoulders: { main: ['shoulders'], helps: ['triceps'] },
  biceps: { main: ['biceps'], helps: ['forearms'] },
  triceps: { main: ['triceps'], helps: [] },
  legs: { main: ['quads'], helps: ['glutes', 'hamstrings'] },
  glutes: { main: ['glutes'], helps: ['hamstrings'] },
  core: { main: ['abs'], helps: ['side_abs'] },
  full_body: { main: ['glutes', 'quads', 'upper_back'], helps: ['hamstrings', 'lower_back'] },
}

type LiftParts = Pick<Exercise, 'libraryKey' | 'muscleGroup'>

/** Which muscles a lift works: from the library, else a guess from its muscle group. */
export const musclesOf = ({ libraryKey, muscleGroup }: LiftParts): MusclesWorked =>
  libraryKey && isLibraryKey(libraryKey) ? LIBRARY_MUSCLES[libraryKey] : GROUP_MUSCLES[muscleGroup]

/** The name an injury to a body part goes by. */
export const injuryAreaOf = (part: BodyPart): InjuryArea =>
  part === 'shoulders' ? 'shoulder' : part

/** The part of the body map an injury shows on. */
export const bodyPartOf = (area: InjuryArea): BodyPart => (area === 'shoulder' ? 'shoulders' : area)

const isBodyArea = (area: InjuryArea): area is BodyArea =>
  (BODY_AREAS as readonly string[]).includes(area)

/**
 * Everywhere a lift puts load, for checking against injuries: the joints and back areas it was
 * given, and every other muscle it works or that helps. The areas a lift was given are trusted
 * for the shoulders and back, so a lift marked gentle there stays gentle.
 */
export const areasLoadedBy = (
  exercise: Pick<Exercise, 'loadedAreas'> & Partial<LiftParts>,
): InjuryArea[] => {
  const { muscleGroup, libraryKey = null } = exercise
  if (!muscleGroup) return exercise.loadedAreas
  const { main, helps } = musclesOf({ muscleGroup, libraryKey })
  const muscles = [...main, ...helps].map(injuryAreaOf).filter((area) => !isBodyArea(area))
  return [...exercise.loadedAreas, ...muscles]
}

/** What cardio loads, for an injury's timeline. Injuries never limit cardio: there is no plan. */
export const CARDIO_LOADS: Record<CardioActivity, readonly InjuryArea[]> = {
  run: ['hip', 'knee', 'ankle', 'quads', 'hamstrings', 'shins', 'calves'],
  walk: ['knee', 'ankle', 'calves'],
  cycle: ['knee', 'quads'],
  row: ['shoulder', 'upper_back', 'lower_back', 'wrist'],
  swim: ['shoulder', 'upper_back'],
  dance: ['hip', 'knee', 'ankle', 'calves'],
  basketball: ['knee', 'ankle', 'quads', 'calves'],
  elliptical: ['knee', 'quads'],
  hiit: ['knee', 'ankle', 'quads'],
  other: [],
}

export const isMuscle = (part: BodyPart): part is Muscle =>
  (MUSCLES as readonly string[]).includes(part)
