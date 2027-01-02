import type { Result } from '@/lib/result'
import { stopsFor, type SplitPreset } from '../domain/money-split-preset.entity'
import { percentFor } from '../domain/money-split.entity'
import { MIN_SPLIT_PRESETS, type MoneyError } from '../domain/money.constants'
import type { SplitPresetRepository } from './money-split-preset.repository'
import type { MoneyPeople } from './money.ports'

type DeleteSplitPresetDeps = { people: MoneyPeople; presets: SplitPresetRepository }

/** Takes a stop off the split slider, as long as two are left. Bills split that way keep it. */
export const deleteSplitPreset =
  ({ people, presets }: DeleteSplitPresetDeps) =>
  async (id: string): Promise<Result<null, MoneyError>> => {
    const existing = await presets.list()
    const removed = existing.find((preset) => preset.id === id)
    if (!removed) return { ok: false, error: 'not-found' }
    const percent = percentFor(removed, people.me.id)
    const isSame = (preset: SplitPreset) => percentFor(preset, people.me.id) === percent
    const left = existing.filter((preset) => !isSame(preset))
    if (stopsFor(left, people.me.id).length < MIN_SPLIT_PRESETS) {
      return { ok: false, error: 'invalid-input' }
    }
    // Two phones opening Money for the first time at once each add the starting stops.
    for (const copy of existing.filter(isSame)) await presets.softDelete(copy.id)
    return { ok: true, value: null }
  }
