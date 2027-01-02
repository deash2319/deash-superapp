/** A photo taken from a place's reel, or one of ours added in its stead. */
export type Still = { id: string; placeId: string; path: string; position: number }

/** With the address it can be shown at now; null when it cannot be. */
export type ShownStill = Still & { src: string | null }

/** The photo a place goes by: the one picked, or its first until someone picks. */
export const coverOf = <T extends Still>(
  place: { id: string; coverStillId: string | null },
  stills: readonly T[],
): T | null => {
  const own = stills.filter((still) => still.placeId === place.id)
  const first = [...own].sort((a, b) => a.position - b.position)[0]
  return own.find((still) => still.id === place.coverStillId) ?? first ?? null
}
