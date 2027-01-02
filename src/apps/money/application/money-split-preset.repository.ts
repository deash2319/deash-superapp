import type { SplitPreset } from '../domain/money-split-preset.entity'

/** Where the split slider's stops are kept. Both of you see and change them. */
export type SplitPresetRepository = {
  list: () => Promise<SplitPreset[]>
  /** Whether the household ever had a stop, deleted ones included, so starters come only once. */
  everMade: () => Promise<boolean>
  /** Adds these stops, all or none. */
  add: (presets: readonly SplitPreset[]) => Promise<void>
  /** Adds the stop, or replaces the one with the same id. */
  save: (preset: SplitPreset) => Promise<void>
  softDelete: (id: string) => Promise<void>
}
