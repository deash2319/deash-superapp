import { EVEN_PERCENT, formatPercent, percentFor, restOf } from './money-split.entity'
import { DEFAULT_SPLIT_PERCENTS } from './money.constants'

/**
 * One stop on the split slider, shared by both of you: `personId` covers `percent`, the other
 * person the rest (ADR-0022). Changing a stop never changes a saved bill.
 */
export type SplitPreset = { id: string; personId: string; percent: number }

/** The stops from my side, lowest first, each once. `current` is added when it isn't a stop. */
export const stopsFor = (presets: readonly SplitPreset[], meId: string, current?: number) => {
  const mine = presets.map((preset) => percentFor(preset, meId))
  return [...new Set(current === undefined ? mine : [...mine, current])].sort((a, b) => a - b)
}

/** The stops themselves in that order, for the list in Settings: of two the same, the first. */
export const presetsInOrder = (presets: readonly SplitPreset[], meId: string) =>
  stopsFor(presets, meId).flatMap(
    (stop) => presets.find((preset) => percentFor(preset, meId) === stop) ?? [],
  )

/** The stop closest to a place on the slider; of two as near, the lower. */
export const nearestStop = (percent: number, stops: readonly number[]) =>
  stops.reduce(
    (best, stop) => (Math.abs(stop - percent) < Math.abs(best - percent) ? stop : best),
    stops[0] ?? percent,
  )

/** Whether a stop already gives this split, whichever of you it was written for. */
export const isPresetTaken = (
  presets: readonly SplitPreset[],
  draft: { personId: string; percent: number; exceptId?: string },
) =>
  presets.some(
    (preset) =>
      preset.id !== draft.exceptId && percentFor(preset, draft.personId) === draft.percent,
  )

/** The five stops a household starts with, in the name of whoever opens Money first. */
export const startingPresets = (personId: string, newId: () => string): SplitPreset[] =>
  DEFAULT_SPLIT_PERCENTS.map((percent) => ({ id: newId(), personId, percent }))

/** `35` → `35/65`: my part first. */
export const splitLabel = (mine: number) => `${mine}/${restOf(mine)}`

/** A split in words, from my side. */
export const splitName = (mine: number, otherName: string) => {
  if (mine === 0) return `${otherName} covers it all`
  if (mine === 100) return 'You cover it all'
  if (mine === EVEN_PERCENT) return splitLabel(mine)
  return `You ${mine} / ${otherName} ${restOf(mine)}`
}

/** What a screen reader says for a place on the slider. */
export const splitSpoken = (mine: number, otherName: string) =>
  `You ${formatPercent(mine)}, ${otherName} ${formatPercent(restOf(mine))}`

/** Labels closer than this many points to another would sit on top of it. */
const LABEL_ROOM = 12

/** The stops with room for a label under the slider: always the picked one, then the rest in order. */
export const labelledStops = (stops: readonly number[], picked: number) => {
  const shown = stops.includes(picked) ? [picked] : []
  for (const stop of stops) {
    if (shown.every((other) => Math.abs(other - stop) >= LABEL_ROOM)) shown.push(stop)
  }
  return shown.sort((a, b) => a - b)
}
