/**
 * Friend Card v1: the small message two separately built apps send each other about today. Every
 * name and value here is agreed with friends' apps, so nothing may be renamed or change its
 * meaning; only optional fields can be added, after asking them (ADR-0029).
 */

/** Today's totals a card can hold, with the most that is believed. */
export const FRIEND_NUMBERS = {
  kcal: 20_000,
  protein_g: 1_000,
  carbs_g: 2_000,
  fat_g: 1_000,
  fibre_g: 300,
  water_ml: 20_000,
  steps: 200_000,
  sleep_h: 24,
} as const
export type FriendNumber = keyof typeof FRIEND_NUMBERS
const NUMBER_KEYS = Object.keys(FRIEND_NUMBERS) as FriendNumber[]

/** What a person can be near their own target in. */
export const FRIEND_LEVELS = [
  'kcal',
  'protein',
  'carbs',
  'fat',
  'fibre',
  'water',
  'steps',
  'sleep',
] as const
export type FriendLevel = (typeof FRIEND_LEVELS)[number]
/** 0 to 3 are quarters of the way, 4 is reached and 5 well over. */
export const MAX_LEVEL = 5

export const FRIEND_SESSION_TYPES = [
  'gym',
  'run',
  'walk',
  'swim',
  'ride',
  'sport',
  'class',
  'other',
] as const
export type FriendSessionType = (typeof FRIEND_SESSION_TYPES)[number]

export const FRIEND_MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'core', 'legs'] as const
export type FriendMuscle = (typeof FRIEND_MUSCLES)[number]

export type FriendSession = {
  type: FriendSessionType
  title: string
  minutes: number | null
  km: number | null
  muscles: FriendMuscle[]
}

/** In `numbers` and `levels`: a key left out is not shared; null is shared with nothing logged yet. */
export type OpenCard = {
  fc: 1
  name: string
  app: string
  away?: undefined
  /** YYYY-MM-DD where the person is. */
  day: string | null
  hour: number | null
  plan?: FriendSessionType | 'rest'
  /** Left out when training is not shared; empty when there is none yet. */
  sessions?: FriendSession[]
  numbers: Partial<Record<FriendNumber, number | null>>
  levels: Partial<Record<FriendLevel, number | null>>
  /** What they care about most, in order; null keeps a place empty. */
  picks?: (FriendLevel | null)[]
}
/** Sharing is paused. */
export type AwayCard = { fc: 1; name: string; app: string; away: true }
export type FriendCard = OpenCard | AwayCard

export const MAX_SESSIONS = 8
const NAME_LENGTH = 24
const TITLE_LENGTH = 40
const MAX_PICKS = 4

type Loose = Record<string, unknown>
const asObject = (value: unknown): Loose =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {}

/** Plain text from someone else's app: no control or invisible characters, and never long. */
export const plainText = (value: unknown, length: number) =>
  typeof value === 'string'
    ? value
        .replace(/[\p{Cc}\p{Cf}]/gu, '')
        .trim()
        .slice(0, length)
    : ''

/** The name on a card or an invite; "Friend" when there is none. */
export const friendName = (value: unknown) => plainText(value, NAME_LENGTH) || 'Friend'

const amount = (value: unknown, max: number) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max ? value : null

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | null =>
  list.find((each) => each === value) ?? null

const levelOrNull = (value: unknown) =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_LEVEL ? Number(value) : null

/** Only the keys that were sent, so "not shared" stays different from "nothing yet". */
const sentOnly = <K extends string>(
  from: unknown,
  keys: readonly K[],
  read: (value: unknown, key: K) => number | null,
) => {
  const sent = asObject(from)
  return Object.fromEntries(
    keys.filter((key) => Object.hasOwn(sent, key)).map((key) => [key, read(sent[key], key)]),
  ) as Partial<Record<K, number | null>>
}

const cleanSession = (value: unknown): FriendSession => {
  const session = asObject(value)
  const muscles = Array.isArray(session.muscles) ? session.muscles : []
  return {
    type: oneOf(FRIEND_SESSION_TYPES, session.type) ?? 'other',
    title: plainText(session.title, TITLE_LENGTH),
    minutes: amount(session.minutes, 1_440),
    km: amount(session.km, 1_000),
    muscles: FRIEND_MUSCLES.filter((muscle) => muscles.includes(muscle)),
  }
}

const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)

const isHour = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) < 24

/**
 * Reads a card, mine on the way out as much as a friend's on the way in. Whatever is not on the
 * list above is dropped, so a weight, a note or an injury can never be sent or shown.
 *
 * Written by hand rather than as a zod schema: it must treat odd values exactly as friends' apps
 * do, which is to keep the card and empty the value. Throws for anything that is not a v1 card.
 */
export const cleanCard = (raw: unknown): FriendCard => {
  const sent = asObject(raw)
  if (sent.fc !== 1) throw new Error('not a v1 card')
  const who = { fc: 1 as const, name: friendName(sent.name), app: plainText(sent.app, NAME_LENGTH) }
  if (sent.away === true) return { ...who, away: true }
  const plan = sent.plan === 'rest' ? 'rest' : oneOf(FRIEND_SESSION_TYPES, sent.plan)
  return {
    ...who,
    day: isDay(sent.day) ? sent.day : null,
    hour: isHour(sent.hour) ? sent.hour : null,
    ...(plan && { plan }),
    ...(Array.isArray(sent.sessions) && {
      sessions: sent.sessions.slice(0, MAX_SESSIONS).map(cleanSession),
    }),
    numbers: sentOnly(sent.numbers, NUMBER_KEYS, (value, key) =>
      amount(value, FRIEND_NUMBERS[key]),
    ),
    levels: sentOnly(sent.levels, FRIEND_LEVELS, levelOrNull),
    ...(Array.isArray(sent.picks) && {
      picks: sent.picks.slice(0, MAX_PICKS).map((pick) => oneOf(FRIEND_LEVELS, pick)),
    }),
  }
}
