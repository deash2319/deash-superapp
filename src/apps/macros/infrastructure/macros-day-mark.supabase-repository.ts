import { z } from 'zod'
import type { DayMarkRepository } from '../application/macros-day-mark.repository'
import type { DateKey } from '../domain/macros-day.entity'
import { DAY_SAID, MAIN_MEALS, type DayMark, type MainMeal } from '../domain/macros-day-mark.entity'
import { throwIfFailed, type MacrosSupabaseContext } from './macros-food-entry.supabase-repository'

/** PostgREST returns at most 1,000 rows per request, which years of marks can pass. */
export const MARKS_PAGE_SIZE = 1000

const markRowSchema = z.object({
  person_id: z.string(),
  marked_on: z.string(),
  said: z.enum(DAY_SAID),
  meal: z.enum(MAIN_MEALS).nullable(),
})

const toDayMark = (row: unknown): DayMark => {
  const { person_id, marked_on, said, meal } = markRowSchema.parse(row)
  return { personId: person_id, day: marked_on, said, meal }
}

/**
 * What people said about their days, kept in `macros.day_marks`. The household reads both
 * people's; row-level security lets each change only their own.
 */
export const createSupabaseDayMarkRepository = ({
  client,
  householdId,
  userId,
}: MacrosSupabaseContext): DayMarkRepository => {
  const table = () => client.schema('macros').from('day_marks')

  const markDeleted = async (personId: string, day: DateKey, meal: MainMeal | null) => {
    const live = table()
      .update({ is_deleted: true, deleted_at: new Date().toISOString(), deleted_by: userId })
      .eq('household_id', householdId)
      .eq('person_id', personId)
      .eq('marked_on', day)
      .eq('is_deleted', false)
    const { data, error } = await (
      meal === null ? live.is('meal', null) : live.eq('meal', meal)
    ).select('id')
    throwIfFailed(error)
    return (data ?? []).map((row: { id: string }) => row.id)
  }

  return {
    listForPerson: async (personId, since) => {
      const marks: DayMark[] = []
      for (let from = 0; ; from += MARKS_PAGE_SIZE) {
        const { data, error } = await table()
          .select('id, person_id, marked_on, said, meal')
          .eq('household_id', householdId)
          .eq('person_id', personId)
          .eq('is_deleted', false)
          .gte('marked_on', since)
          .order('id')
          .range(from, from + MARKS_PAGE_SIZE - 1)
        throwIfFailed(error)
        marks.push(...(data ?? []).map(toDayMark))
        if (!data || data.length < MARKS_PAGE_SIZE) return marks
      }
    },

    set: async ({ personId, day, said, meal }) => {
      // The old mark goes first: a unique index allows one live mark in each place.
      const old = await markDeleted(personId, day, meal)
      const { error } = await table().insert({
        household_id: householdId,
        person_id: personId,
        marked_on: day,
        said,
        meal,
      })
      if (error && old.length > 0) {
        // Put it back, so a failed save never loses what was said before.
        await table()
          .update({ is_deleted: false, deleted_at: null, deleted_by: null })
          .in('id', old)
      }
      throwIfFailed(error)
    },

    clear: async (personId, day, meal) => {
      await markDeleted(personId, day, meal)
    },
  }
}
