import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { BillSortingRepository } from '../application/money-bill-sorting.repository'
import { CATEGORY_COLUMNS } from './money-category.supabase-repository'
import { categoryRowSchema, mapRows, toCategory } from './money.mappers'
import { readAll, unwrap } from './money-rows.supabase-repository'

const takenRowSchema = z.object({
  id: z.string(),
  household_id: z.string(),
  description: z.string(),
})
const ruleRowSchema = z.object({ match: z.string(), category_id: z.string() })
const friendRowSchema = z.object({ name: z.string(), paynow_name: z.string().nullable() })
const memberRowSchema = z.object({ user_id: z.string() })
const profileRowSchema = z.object({ display_name: z.string().nullable() })

/**
 * The bills of Us that wait to be sorted, in every household.
 * DECISION: the service role, which skips RLS, because nobody is signed in when a saved bill or
 * the schedule asks for this — ADR-0033. It reads no bill's amount and nothing of anyone's Mine, and
 * writes only through `money.take_bills_to_sort` and `money.file_bill`, which fill blanks alone.
 */
export const createSupabaseBillSortingRepository = (
  admin: SupabaseClient,
): BillSortingRepository => {
  const money = () => admin.schema('money')
  return {
    take: async (limit) =>
      mapRows(
        takenRowSchema,
        unwrap(await money().rpc('take_bills_to_sort', { p_limit: limit }), 'take bills to sort'),
        (row) => ({ id: row.id, householdId: row.household_id, description: row.description }),
      ),

    household: async (householdId) => {
      const [categories, rules, friends, members] = await Promise.all([
        readAll('list categories to sort into', (from, to) =>
          money()
            .from('categories')
            .select(CATEGORY_COLUMNS)
            .eq('household_id', householdId)
            .is('owner_id', null)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
        readAll('list what the sorting was taught', (from, to) =>
          money()
            .from('shared_category_rules')
            .select('match, category_id')
            .eq('household_id', householdId)
            .eq('is_deleted', false)
            .order('id')
            .range(from, to),
        ),
        // Removed friends too: their names are still in old and new descriptions.
        readAll('list names to leave out', (from, to) =>
          money()
            .from('friends')
            .select('name, paynow_name')
            .eq('household_id', householdId)
            .order('id')
            .range(from, to),
        ),
        readAll('list members to leave out', (from, to) =>
          admin
            .schema('core')
            .from('household_members')
            .select('user_id')
            .eq('household_id', householdId)
            .order('id')
            .range(from, to),
        ),
      ])
      const memberIds = mapRows(memberRowSchema, members, (row) => row.user_id)
      const profiles = unwrap(
        await admin.schema('core').from('profiles').select('display_name').in('id', memberIds),
        'list member names to leave out',
      )
      return {
        categories: mapRows(categoryRowSchema, categories, toCategory),
        rules: mapRows(ruleRowSchema, rules, (row) => ({
          match: row.match,
          categoryId: row.category_id,
        })),
        names: [
          ...mapRows(profileRowSchema, profiles, (row) => row.display_name ?? ''),
          ...mapRows(friendRowSchema, friends, (row) => `${row.name} ${row.paynow_name ?? ''}`),
        ].filter((name) => name.trim() !== ''),
      }
    },

    file: async ({ id, description }, categoryId) =>
      unwrap(
        await money().rpc('file_bill', {
          p_id: id,
          p_description: description,
          p_category: categoryId,
        }),
        'file a bill',
      ) === true,
  }
}
