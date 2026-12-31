/*
 * How a body feels, part by part: shared by Fitness on the phone and Health on the laptop, which
 * never import each other. Fitness owns the data and checks it again before saving.
 */

/** Joints first, then muscles from the top down. */
export const BODY_JOINTS = ['neck', 'elbow', 'wrist', 'hip', 'knee', 'ankle'] as const
export const BODY_MUSCLES = [
  'traps',
  'shoulders',
  'chest',
  'upper_back',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'side_abs',
  'lower_back',
  'glutes',
  'inner_thighs',
  'quads',
  'hamstrings',
  'shins',
  'calves',
] as const
export type BodyJoint = (typeof BODY_JOINTS)[number]
export type BodyMuscle = (typeof BODY_MUSCLES)[number]
export type BodyPart = BodyJoint | BodyMuscle

export type BodySide = 'left' | 'right'
export type MarkSide = BodySide | 'both'

export const BODY_FEELINGS = ['good_sore', 'too_sore', 'unworked', 'hurts'] as const
export type BodyFeeling = (typeof BODY_FEELINGS)[number]

/** One marked part. A part has either one mark for both sides, or at most one for each side. */
export type BodyMark = { part: BodyPart; side: MarkSide; feeling: BodyFeeling }

export const BODY_PART_LABELS: Record<BodyPart, string> = {
  neck: 'Neck',
  elbow: 'Elbow',
  wrist: 'Wrist and hand',
  hip: 'Hip',
  knee: 'Knee',
  ankle: 'Ankle and foot',
  traps: 'Traps',
  shoulders: 'Shoulders',
  chest: 'Chest',
  upper_back: 'Upper back and lats',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  side_abs: 'Side abs',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  inner_thighs: 'Inner thighs',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  shins: 'Shins',
  calves: 'Calves',
}

export const BODY_FEELING_LABELS: Record<BodyFeeling, string> = {
  good_sore: 'Good sore',
  too_sore: 'Too sore',
  unworked: 'Feels unworked',
  hurts: 'Hurts',
}

/** Joints don't get sore from training or need work, so they can only be marked as hurting. */
export const isJoint = (part: BodyPart): part is BodyJoint =>
  (BODY_JOINTS as readonly string[]).includes(part)

/** "Quads", "Left quads", "Right knee". */
export const partName = (part: BodyPart, side: MarkSide) => {
  const name = BODY_PART_LABELS[part]
  if (side === 'both') return name
  return `${side === 'left' ? 'Left' : 'Right'} ${name.toLowerCase()}`
}

/** How one side of a part feels, or null when nothing was said. */
export const feelingOf = (
  marks: readonly BodyMark[],
  part: BodyPart,
  side: MarkSide,
): BodyFeeling | null =>
  marks.find((mark) => mark.part === part && (mark.side === side || mark.side === 'both'))
    ?.feeling ?? null

/**
 * The marks with a part set to a feeling, or cleared with null. Setting one side of a part marked
 * on both keeps the other side as it was; two sides that end up the same become one mark.
 */
export const withMark = (
  marks: readonly BodyMark[],
  part: BodyPart,
  side: MarkSide,
  feeling: BodyFeeling | null,
): BodyMark[] => {
  const others = marks.filter((mark) => mark.part !== part)
  const left = side === 'right' ? feelingOf(marks, part, 'left') : feeling
  const right = side === 'left' ? feelingOf(marks, part, 'right') : feeling
  if (left && left === right) return [...others, { part, side: 'both', feeling: left }]
  return [
    ...others,
    ...(left ? [{ part, side: 'left' as const, feeling: left }] : []),
    ...(right ? [{ part, side: 'right' as const, feeling: right }] : []),
  ]
}

const keyOf = ({ part, side, feeling }: BodyMark) => `${part}/${side}/${feeling}`

/** True when both say the same, in any order. */
export const sameMarks = (a: readonly BodyMark[], b: readonly BodyMark[]) =>
  a.length === b.length && new Set([...a.map(keyOf), ...b.map(keyOf)]).size === a.length
