import { z } from 'zod'
import {
  cleanCard,
  MAX_LEVEL,
  type FriendCard,
  type FriendLevel,
  type FriendNumber,
  type FriendSession,
} from './fitness-friend-card.entity'

/** What can be shared, in the order the switches show. Only what these apps really keep. */
export const SHARED_ITEMS = ['workouts', 'calories', 'protein', 'carbs', 'fat', 'progress'] as const
export type SharedItem = (typeof SHARED_ITEMS)[number]

export const SHARED_ITEM_LABELS: Record<SharedItem, { title: string; about: string }> = {
  workouts: { title: 'Workouts', about: 'Name, minutes, distance and the muscles worked' },
  calories: { title: 'Calories', about: 'What you have eaten today' },
  protein: { title: 'Protein', about: 'Grams today' },
  carbs: { title: 'Carbs', about: 'Grams today' },
  fat: { title: 'Fat', about: 'Grams today' },
  progress: {
    title: 'How close I am to my targets',
    about: 'In quarters, for the totals above that are on. Never the target itself',
  },
}

/** What one person lets their friends see. */
export type FriendSharing = { isPaused: boolean; items: SharedItem[] }

/** Where everyone starts. */
export const NOTHING_SHARED: FriendSharing = { isPaused: false, items: [] }

export const friendSharingSchema = z.object({
  isPaused: z.boolean(),
  items: z
    .array(z.enum(SHARED_ITEMS))
    // Once each and in order, so the same choice is always saved the same way.
    .transform((items) => SHARED_ITEMS.filter((item) => items.includes(item))),
}) satisfies z.ZodType<FriendSharing>

/** A day's food in Macros: totals, and targets when the person set their own. */
export type FriendFoodDay = {
  /** Null when nothing is logged yet. */
  eaten: Record<FoodItem, number> | null
  /** Calories after exercise, which Macros holds against the target. */
  netCalories: number
  target: Record<FoodItem, number> | null
}

export const FOOD_ITEMS = ['calories', 'protein', 'carbs', 'fat'] as const
type FoodItem = (typeof FOOD_ITEMS)[number]

const ON_CARD: Record<FoodItem, { number: FriendNumber; level: FriendLevel }> = {
  calories: { number: 'kcal', level: 'kcal' },
  protein: { number: 'protein_g', level: 'protein' },
  carbs: { number: 'carbs_g', level: 'carbs' },
  fat: { number: 'fat_g', level: 'fat' },
}

export const sharesFood = ({ isPaused, items }: FriendSharing) =>
  !isPaused && FOOD_ITEMS.some((item) => items.includes(item))

export const sharesWorkouts = ({ isPaused, items }: FriendSharing) =>
  !isPaused && items.includes('workouts')

/** Quarters of the way to a target: 4 is reached and 5 a quarter over. Null without a target. */
export const levelOf = (value: number, target: number) =>
  target > 0 ? Math.min(MAX_LEVEL, Math.max(0, Math.floor((value / target) * 4))) : null

type Today = {
  name: string
  app: string
  /** YYYY-MM-DD and the hour, where the person is. */
  day: string
  hour: number
  sessions: FriendSession[]
  food: FriendFoodDay | null
}

const levelsOf = (items: readonly FoodItem[], { eaten, netCalories, target }: FriendFoodDay) =>
  Object.fromEntries(
    items.flatMap((item) => {
      // No target of their own: nothing to be near, so the level is left out.
      if (!target || target[item] <= 0) return []
      const value = item === 'calories' ? netCalories : eaten?.[item]
      return [[ON_CARD[item].level, eaten ? levelOf(value ?? 0, target[item]) : null]]
    }),
  )

/**
 * My card for today, holding only what is switched on. It ends in `cleanCard`, as every card does,
 * so nothing outside the agreed list can get on it.
 */
export const ownCard = (
  { name, app, day, hour, sessions, food }: Today,
  sharing: FriendSharing,
): FriendCard => {
  if (sharing.isPaused) return cleanCard({ fc: 1, name, app, away: true })
  const foods = food ? FOOD_ITEMS.filter((item) => sharing.items.includes(item)) : []
  return cleanCard({
    fc: 1,
    name,
    app,
    day,
    hour,
    ...(sharesWorkouts(sharing) && { sessions }),
    numbers: Object.fromEntries(
      foods.map((item) => [ON_CARD[item].number, food?.eaten?.[item] ?? null]),
    ),
    levels: food && sharing.items.includes('progress') ? levelsOf(foods, food) : {},
  })
}

/** The first word of a name, which is all a friend's app is told. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''
