import type { Result } from '@/lib/result'
import type { WeddingError } from '../domain/wedding.constants'
import { settingsSchema, type WeddingSettings } from '../domain/wedding-settings.entity'
import type { WeddingRepositories } from './wedding-repositories.repository'

/** Saves the wedding date, the budget and the seats a new table gets. */
export const saveSettings =
  ({ settings }: Pick<WeddingRepositories, 'settings'>) =>
  async (input: WeddingSettings): Promise<Result<WeddingSettings, WeddingError>> => {
    const parsed = settingsSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    await settings.save(parsed.data)
    return { ok: true, value: parsed.data }
  }
