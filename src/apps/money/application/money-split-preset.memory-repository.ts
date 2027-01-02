import type { SplitPreset } from '../domain/money-split-preset.entity'
import { createMemoryRows } from './money-rows.memory-repository'
import type { SplitPresetRepository } from './money-split-preset.repository'

/** The split slider's stops, in memory. */
export const createMemorySplitPresetRepository = (
  seed: readonly SplitPreset[] = [],
): SplitPresetRepository => {
  const rows = createMemoryRows(seed)
  return {
    list: async () => rows.visible(),
    everMade: async () => rows.everything().length > 0,
    add: async (presets) => presets.forEach(rows.put),
    save: async (preset) => rows.put(preset),
    softDelete: async (id) => rows.softDelete(id),
  }
}
