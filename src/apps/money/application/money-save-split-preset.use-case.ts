import type { Result } from '@/lib/result'
import { isPresetTaken, stopsFor, type SplitPreset } from '../domain/money-split-preset.entity'
import { isSplitPercent } from '../domain/money-split.entity'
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
    if (id !== null && !existing.some((preset) => preset.id === id)) {
      return { ok: false, error: 'not-found' }
    }
    const isFull = id === null && stopsFor(existing, people.me.id).length >= MAX_SPLIT_PRESETS
    if (isFull || isPresetTaken(existing, { personId, percent, exceptId: id ?? undefined })) {
      return { ok: false, error: 'invalid-input' }
    }
    const preset: SplitPreset = { id: id ?? newId(), personId, percent }
    await presets.save(preset)
    return { ok: true, value: preset }
  }
