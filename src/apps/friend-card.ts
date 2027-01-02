import 'server-only'
import { answerFriendApp, type LoadFriendFood } from './fitness'
import { loadFoodDay } from './macros'

type FoodDay = Awaited<ReturnType<typeof loadFoodDay>>

const totalsOf = ({ calories, proteinG, carbsG, fatG }: NonNullable<FoodDay['eaten']>) => ({
  calories,
  protein: proteinG,
  carbs: carbsG,
  fat: fatG,
})

/**
 * Macros' day, as the Friend Card needs it. Apps never import each other, so this file, like
 * `health-sources.ts`, reads Macros through its public index and hands it to Fitness (ADR-0028).
 */
export const loadFriendFood: LoadFriendFood = async (ask) => {
  const { eaten, target, netCalories } = await loadFoodDay(ask)
  return { eaten: eaten && totalsOf(eaten), target: target && totalsOf(target), netCalories }
}

/** Answers a friend's app on the public route (ADR-0029). */
export const answerFriend = (request: Request): Promise<Response> =>
  answerFriendApp(request, loadFriendFood)
