import type { Result } from '@/lib/result'
import {
  defaultSettings,
  settingsChangeSchema,
  type PersonSettings,
  type SettingsChange,
} from '../domain/pins-settings.entity'
import type { PinsError } from '../domain/pins.constants'
import type { PinsRepositories } from './pins-repositories.repository'
import type { NewId } from './pins.ports'

type SettingsDeps = Pick<PinsRepositories, 'settings'> & { newId: NewId; personId: string }

/** The signed-in person's settings, or where everyone starts. */
export const readSettings = async ({ settings, newId, personId }: SettingsDeps) =>
  (await settings.list()).find(({ ownerId }) => ownerId === personId) ??
  defaultSettings(newId(), personId)

/** Changes the signed-in person's own settings; the rest stay as they are. */
export const saveSettings =
  (deps: SettingsDeps) =>
  async (change: SettingsChange): Promise<Result<PersonSettings, PinsError>> => {
    const parsed = settingsChangeSchema.safeParse(change)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const current = await readSettings(deps)
    return { ok: true, value: await deps.settings.save({ ...current, ...parsed.data }) }
  }
