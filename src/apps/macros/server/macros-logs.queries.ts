import 'server-only'
import { cache } from 'react'
import { getViewer } from '@/lib/auth/viewer'
import { getHubContext } from '@/lib/hub-context/hub-context.queries'
import { DEFAULT_TARGETS } from '../domain/macros.constants'
import type { Burn } from '../domain/macros-burn.entity'
import { addDaysToKey, fromDateKey, type DateKey } from '../domain/macros-day.entity'
import type { DayMark } from '../domain/macros-day-mark.entity'
import type { FoodEntry } from '../domain/macros-food-entry.entity'
import type { Nutrition } from '../domain/macros-nutrition.entity'
import { createSupabaseBurnRepository } from '../infrastructure/macros-burn.supabase-repository'
import { createSupabaseDayMarkRepository } from '../infrastructure/macros-day-mark.supabase-repository'
import { createSupabaseFoodEntryRepository } from '../infrastructure/macros-food-entry.supabase-repository'
import { createSupabaseTargetRepository } from '../infrastructure/macros-target.supabase-repository'

/** One person's last 7 days of food, their targets and exercise burns, as Ask and the hub's widgets see them. */
export type MacrosLog = {
  targets: Nutrition
  usesDefaultTargets: boolean
  entries: FoodEntry[]
  burns: Burn[]
  marks: DayMark[]
}

/** The reader's log and the other person's, each with their name; null without a partner. */
export type BothLogs = { own: MacrosLog; other: { name: string; log: MacrosLog } | null }

/**
 * Both people's last 7 days, read as the person asking so row-level security decides what is
 * seen (ADR-0013: the household reads both food logs). No photos are signed: neither Ask nor the
 * widgets show them. Read once per request, however many widgets ask. Read only.
 */
export const loadBothLogs = cache(async (today: DateKey): Promise<BothLogs> => {
  const viewer = await getViewer()
  if (!viewer.ok) throw new Error(`macros: read failed: ${viewer.error}`)
  const context = viewer.value
  const entries = createSupabaseFoodEntryRepository(context)
  const targets = createSupabaseTargetRepository(context)
  const burns = createSupabaseBurnRepository(context)
  const marks = createSupabaseDayMarkRepository(context)
  const since = addDaysToKey(today, -6)
  // A day early, as the server's midnight may come before the phone's; extra burns do no harm.
  const burnsSince = fromDateKey(addDaysToKey(since, -1))
  const logOf = async (personId: string): Promise<MacrosLog> => {
    const [listed, saved, burnt, said] = await Promise.all([
      entries.listForPerson(personId, since),
      targets.findForPerson(personId),
      burns.listForPerson(personId, burnsSince),
      marks.listForPerson(personId, since),
    ])
    return {
      targets: saved
        ? {
            calories: saved.calories,
            proteinG: saved.proteinG,
            carbsG: saved.carbsG,
            fatG: saved.fatG,
          }
        : { ...DEFAULT_TARGETS },
      usesDefaultTargets: !saved,
      entries: listed,
      burns: burnt,
      marks: said,
    }
  }
  const hub = await getHubContext()
  const partner = hub?.members.find((member) => member.id !== context.userId) ?? null
  const [own, other] = await Promise.all([
    logOf(context.userId),
    partner ? logOf(partner.id) : Promise.resolve(null),
  ])
  return { own, other: partner && other ? { name: partner.name || 'Partner', log: other } : null }
})
