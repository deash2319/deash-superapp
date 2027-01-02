import type { Result } from '@/lib/result'
import { isPresetTaken, stopsFor, type SplitPreset } from '../domain/money-split-preset.entity'
import { isSplitPercent, percentFor } from '../domain/money-split.entity'
import { MAX_SPLIT_PRESETS, type MoneyError } from '../domain/money.constants'
import type { SplitPresetRepository } from './money-split-preset.repository'
import type { MoneyPeople, NewId } from './money.ports'

/** `id` null adds a stop; an id changes that one. */
export type SplitPresetDraft = { id: string | null; personId: string; percent: number }

type SaveSplitPresetDeps = { people: MoneyPeople; presets: SplitPresetRepository; newId: NewId }

/** Adds or changes a stop on the split slider, for both of you. No saved bill changes with it. */
export const saveSplitPreset =
  ({ people, presets, newId }: SaveSplitPresetDeps) =>
  async ({ id, personId, percent }: SplitPresetDraft): Promise<Result<SplitPreset, MoneyError>> => {
    const members = [people.me.id, people.partner?.id]
    if (!isSplitPercent(percent) || !members.includes(personId)) {
      return { ok: false, error: 'invalid-input' }
    }
    const existing = await presets.list()
    const changed = existing.find((preset) => preset.id === id)
    if (id !== null && !changed) return { ok: false, error: 'not-found' }
    const isFull = id === null && stopsFor(existing, people.me.id).length >= MAX_SPLIT_PRESETS
    if (isFull || isPresetTaken(existing, { personId, percent, exceptId: id ?? undefined })) {
      return { ok: false, error: 'invalid-input' }
    }
    const preset: SplitPreset = { id: id ?? newId(), personId, percent }
    await presets.save(preset)
    // Two phones opening Money for the first time at once each add the starting stops, so the one
    // that was changed can have a copy, which would stay behind on the slider.
    const wasAt = changed && percentFor(changed, people.me.id)
    const copies = existing.filter(
      (each) => each !== changed && percentFor(each, people.me.id) === wasAt,
    )
    for (const copy of copies) await presets.softDelete(copy.id)
    return { ok: true, value: preset }
  }
