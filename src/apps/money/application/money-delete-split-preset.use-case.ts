import type { Result } from '@/lib/result'
import { stopsFor } from '../domain/money-split-preset.entity'
import { MIN_SPLIT_PRESETS, type MoneyError } from '../domain/money.constants'
import type { SplitPresetRepository } from './money-split-preset.repository'
import type { MoneyPeople } from './money.ports'

type DeleteSplitPresetDeps = { people: MoneyPeople; presets: SplitPresetRepository }

/** Takes a stop off the split slider, as long as two are left. Bills split that way keep it. */
export const deleteSplitPreset =
  ({ people, presets }: DeleteSplitPresetDeps) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const existing = await presets.list()
    const left = existing.filter((preset) => preset.id !== id)
    if (left.length === existing.length) return { ok: false, error: 'not-found' }
    if (stopsFor(left, people.me.id).length < MIN_SPLIT_PRESETS) {
      return { ok: false, error: 'invalid-input' }
    }
    await presets.softDelete(id)
    return { ok: true, value: null }
  }
