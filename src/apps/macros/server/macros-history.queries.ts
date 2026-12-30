import 'server-only'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { DEFAULT_TARGETS } from '../domain/macros.constants'
import type { Burn } from '../domain/macros-burn.entity'
import type { Nutrition } from '../domain/macros-nutrition.entity'
import { createSupabaseBurnRepository } from '../infrastructure/macros-burn.supabase-repository'
import {
  listFoodTotals,
  type FoodTotal,
} from '../infrastructure/macros-food-totals.supabase-repository'
import { createSupabaseTargetRepository } from '../infrastructure/macros-target.supabase-repository'

/** Everything a person ate and burnt since they started, as totals, and their target today. */
export type FoodHistory = {
  target: Pick<Nutrition, 'calories' | 'proteinG'>
  foods: FoodTotal[]
  burns: Burn[]
}

/** Both people's, each with their name; `other` is null without a partner. */
export type BothFoodHistories = {
  own: FoodHistory
  other: { name: string; history: FoodHistory } | null
}

const EVER = new Date(0)

/**
 * The whole food history for Health, read as the person asking, so row-level security decides
 * what is seen (ADR-0013: the household reads both food logs). Null when signed out.
 */
export const loadFoodHistories = async (): Promise<BothFoodHistories | null> => {
  const viewer = await getViewer()
  if (!viewer.ok) return null
  const context = viewer.value
  const targets = createSupabaseTargetRepository(context)
  const burns = createSupabaseBurnRepository(context)
  const historyOf = async (personId: string): Promise<FoodHistory> => {
    const [foods, saved, burnt] = await Promise.all([
      listFoodTotals(context, personId),
      targets.findForPerson(personId),
      burns.listForPerson(personId, EVER),
    ])
    const { calories, proteinG } = saved ?? DEFAULT_TARGETS
    return { target: { calories, proteinG }, foods, burns: burnt }
  }
  const hub = await getHubContext()
  const partner = hub?.members.find((member) => member.id !== context.userId) ?? null
  const [own, theirs] = await Promise.all([
    historyOf(context.userId),
    partner ? historyOf(partner.id) : null,
  ])
  return {
    own,
    other: partner && theirs ? { name: partner.name || 'Partner', history: theirs } : null,
  }
}
