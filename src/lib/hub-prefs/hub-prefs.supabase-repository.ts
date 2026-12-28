import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { readWidgetList } from '@/lib/hub-widgets/hub-widget.entity'
import {
  hubLookSchema,
  type HubLookChange,
  type HubPrefs,
  type HubScreen,
} from './hub-prefs.entity'
import type { HubPrefsRepository } from './hub-prefs.ports'

export type HubPrefsDb = {
  /** Made per request by the server, so row-level security sees who is asking. */
  client: SupabaseClient
  householdId: string
  userId: string
}

const dbError = (what: string, error: { message?: string; code?: string }) =>
  new Error(`hub prefs: ${what} failed: ${error.message || error.code || 'unknown error'}`)

const COLUMNS = 'id, laptop_style, phone_style, backdrop, effect, laptop_widgets, phone_widgets'

const rowSchema = z.object({
  id: z.string(),
  laptop_style: z.unknown().optional(),
  phone_style: z.unknown().optional(),
  backdrop: z.unknown().optional(),
  effect: z.unknown().optional(),
  laptop_widgets: z.unknown().optional(),
  phone_widgets: z.unknown().optional(),
})

const toPrefs = (row: z.output<typeof rowSchema>): HubPrefs => ({
  look: hubLookSchema.parse({
    laptopStyle: row.laptop_style,
    phoneStyle: row.phone_style,
    backdrop: row.backdrop,
    effect: row.effect,
  }),
  widgets: {
    laptop: readWidgetList(row.laptop_widgets),
    phone: readWidgetList(row.phone_widgets),
  },
})

const lookColumns = ({ laptopStyle, phoneStyle, backdrop, effect }: HubLookChange) =>
  // Columns left undefined are dropped from the request, so only what changed is written.
  ({ laptop_style: laptopStyle, phone_style: phoneStyle, backdrop, effect })

const WIDGET_COLUMNS: Record<HubScreen, string> = {
  laptop: 'laptop_widgets',
  phone: 'phone_widgets',
}

// Two saves at once can both find no row and both insert; the second hits the live unique index.
const UNIQUE_VIOLATION = '23505'

/** `core.hub_prefs` as the signed-in person: RLS shows and changes only their own row. */
export const createSupabaseHubPrefsRepository = ({
  client,
  householdId,
  userId,
}: HubPrefsDb): HubPrefsRepository => {
  const table = () => client.schema('core').from('hub_prefs')

  const findRow = async () => {
    const { data, error } = await table()
      .select(COLUMNS)
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .eq('is_deleted', false)
      .maybeSingle()
    if (error) throw dbError('find', error)
    return data ? rowSchema.parse(data) : null
  }

  const update = async (id: string, columns: Record<string, unknown>) => {
    const { error } = await table().update(columns).eq('id', id)
    if (error) throw dbError('save', error)
  }

  const save = async (columns: Record<string, unknown>) => {
    const existing = await findRow()
    if (existing) return update(existing.id, columns)
    const { error } = await table().insert({ household_id: householdId, ...columns })
    if (!error) return
    if (error.code !== UNIQUE_VIOLATION) throw dbError('add', error)
    const raced = await findRow()
    if (!raced) throw dbError('add', error)
    await update(raced.id, columns)
  }

  return {
    find: async () => {
      const row = await findRow()
      return row ? toPrefs(row) : null
    },
    saveLook: (change) => save(lookColumns(change)),
    saveWidgets: (screen, widgets) => save({ [WIDGET_COLUMNS[screen]]: widgets }),
  }
}
