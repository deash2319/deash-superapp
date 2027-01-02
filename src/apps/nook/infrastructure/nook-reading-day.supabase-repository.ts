import { z } from 'zod'
import type { ReadingDayRepository } from '../application/nook-reading-day.repository'
import {
  readAllPages,
  throwIfFailed,
  type NookSupabaseContext,
} from './nook-row.supabase-repository'

const rowSchema = z.object({ owner_id: z.string(), read_on: z.string() })

/** Postgres's code for a row that is already there. */
const ALREADY_THERE = '23505'

/** Days read, kept in `nook.reading_days`, one live row per person and day. */
export const createSupabaseReadingDayRepository = ({
  client,
  householdId,
  userId,
}: NookSupabaseContext): ReadingDayRepository => {
  const table = () => client.schema('nook').from('reading_days')
  return {
    list: async () => {
      const rows = await readAllPages((from, to) =>
        table()
          .select('owner_id, read_on')
          .eq('household_id', householdId)
          .eq('is_deleted', false)
          .order('read_on', { ascending: false })
          .order('id')
          .range(from, to),
      )
      return rows.map((raw) => {
        const row = rowSchema.parse(raw)
        return { ownerId: row.owner_id, readOn: row.read_on }
      })
    },

    // Written without looking first: the unique index settles two saves on one day.
    mark: async (readOn) => {
      const { error } = await table().insert({
        household_id: householdId,
        owner_id: userId,
        read_on: readOn,
      })
      if (error?.code !== ALREADY_THERE) throwIfFailed(error)
    },
  }
}
