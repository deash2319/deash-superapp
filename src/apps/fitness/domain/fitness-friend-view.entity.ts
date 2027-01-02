import type { Muscle } from './fitness.constants'
import {
  FRIEND_LEVELS,
  type FriendCard,
  type FriendLevel,
  type FriendMuscle,
  type FriendNumber,
  type FriendSession,
  type OpenCard,
} from './fitness-friend-card.entity'

/** How a friend's card reads on our page. Anything they left out gets no words at all. */

type Measure = { label: string; number: FriendNumber; show: (value: number) => string }

const whole = (value: number) => Math.round(value).toLocaleString('en-SG')
const grams = (value: number) => `${whole(value)} g`

const MEASURES: Record<FriendLevel, Measure> = {
  kcal: { label: 'Calories', number: 'kcal', show: (value) => `${whole(value)} kcal` },
  protein: { label: 'Protein', number: 'protein_g', show: grams },
  carbs: { label: 'Carbs', number: 'carbs_g', show: grams },
  fat: { label: 'Fat', number: 'fat_g', show: grams },
  fibre: { label: 'Fibre', number: 'fibre_g', show: grams },
  water: {
    label: 'Water',
    number: 'water_ml',
    show: (value) => `${(value / 1000).toLocaleString('en-SG', { maximumFractionDigits: 1 })} L`,
  },
  steps: { label: 'Steps', number: 'steps', show: whole },
  sleep: {
    label: 'Sleep',
    number: 'sleep_h',
    show: (value) => `${value.toLocaleString('en-SG', { maximumFractionDigits: 1 })} h`,
  },
}

const LEVEL_WORDS = [
  'Just started',
  'A quarter of the way',
  'Halfway',
  'Three quarters',
  'Target reached',
  'Past the target',
] as const

export type FriendMeasure = {
  key: FriendLevel
  label: string
  /** "2,050 kcal"; null when only the level is shared. */
  amount: string | null
  /** 0 to 5; null when no level is shared or nothing is logged. */
  level: number | null
  /** How near their target in words, or that nothing is logged yet. */
  words: string | null
}

/** The totals and levels on a card, what they care about most first. */
export const measuresOf = ({ numbers, levels, picks = [] }: OpenCard): FriendMeasure[] => {
  const first = picks.flatMap((pick) => pick ?? [])
  return [...new Set([...first, ...FRIEND_LEVELS])].flatMap((key) => {
    const { label, number, show } = MEASURES[key]
    const value = numbers[number]
    const level = levels[key]
    if (value === undefined && level === undefined) return []
    const isEmpty = (value ?? null) === null && (level ?? null) === null
    return [
      {
        key,
        label,
        amount: typeof value === 'number' ? show(value) : null,
        level: level ?? null,
        words: isEmpty
          ? 'Nothing logged yet'
          : typeof level === 'number'
            ? (LEVEL_WORDS[level] ?? null)
            : null,
      },
    ]
  })
}

const SESSION_WORDS: Record<FriendSession['type'], string> = {
  gym: 'Gym',
  run: 'Run',
  walk: 'Walk',
  swim: 'Swim',
  ride: 'Ride',
  sport: 'Sport',
  class: 'Class',
  other: 'Workout',
}

export const sessionTitle = ({ type, title }: FriendSession) => title || SESSION_WORDS[type]

/** "50 min · 4.7 km"; empty when neither was sent. */
export const sessionDetail = ({ minutes, km }: FriendSession) =>
  [
    minutes !== null && `${Math.round(minutes)} min`,
    km !== null && `${km.toLocaleString('en-SG', { maximumFractionDigits: 1 })} km`,
  ]
    .filter(Boolean)
    .join(' · ')

/**
 * What to say when nobody trained yet. Null when training is not shared, so that a friend who
 * doesn't track it never looks as if they missed it.
 */
export const noTrainingWords = ({ sessions, plan }: OpenCard): string | null => {
  if (!sessions || sessions.length > 0) return null
  if (plan === 'rest') return 'Rest day'
  return plan ? `${SESSION_WORDS[plan]} planned today` : 'No workout yet today'
}

/** The muscles to colour on the body map for each region on a card. */
const MUSCLES_IN: Record<FriendMuscle, readonly Muscle[]> = {
  chest: ['chest'],
  back: ['upper_back', 'lower_back', 'traps'],
  shoulders: ['shoulders'],
  arms: ['biceps', 'triceps', 'forearms'],
  core: ['abs', 'side_abs'],
  legs: ['quads', 'hamstrings', 'glutes', 'inner_thighs', 'shins', 'calves'],
}

export const musclesWorked = ({ sessions = [] }: OpenCard): ReadonlySet<Muscle> =>
  new Set(sessions.flatMap((one) => one.muscles.flatMap((region) => MUSCLES_IN[region])))

/** "9 pm where they are", with the day when it is not the day here; null when they sent no time. */
export const theirTime = ({ day, hour }: OpenCard, today: string): string | null => {
  if (hour === null) return null
  const clock = `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`
  if (!day || day === today) return `${clock} where they are`
  const date = new Date(`${day}T12:00`)
  if (Number.isNaN(date.getTime())) return `${clock} where they are`
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' })
  return `${weekday}, ${clock} where they are`
}

/** A card remembered on this device, and when it was read. */
export type KeptCard = { card: FriendCard; readAt: number }

const MINUTE_MS = 60_000
/** After this a remembered card is forgotten. */
export const KEEP_MS = 2 * 24 * 60 * MINUTE_MS

export const isStillKept = ({ readAt }: Pick<KeptCard, 'readAt'>, now: number) =>
  readAt <= now + MINUTE_MS && now - readAt < KEEP_MS

/** "just now", "5 min ago", "3 hr ago" or "yesterday". */
export const ageText = (readAt: number, now: number) => {
  const minutes = Math.max(0, Math.floor((now - readAt) / MINUTE_MS))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours} hr ago` : 'yesterday'
}
