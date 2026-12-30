import type { Result } from '@/lib/result'
import {
  viewSettingsChangeSchema,
  type ViewSettingsChange,
} from '../domain/calendar-view-settings.entity'
import type { CalendarError } from '../domain/calendar.constants'
import type { ViewSettingsRepository } from './calendar-view-settings.repository'

type SaveViewSettingsDeps = { settings: ViewSettingsRepository }

/** Changes how this person sees the calendar; the other person's settings stay as they are. */
export const saveViewSettings =
  ({ settings }: SaveViewSettingsDeps) =>
  async (change: ViewSettingsChange): Promise<Result<void, CalendarError>> => {
    const parsed = viewSettingsChangeSchema.safeParse(change)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await settings.save(parsed.data)
    return { ok: true, value: undefined }
  }
