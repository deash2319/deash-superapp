/**
 * How a meal is drawn, the same in every app: the colour says what kind of food a part is, the
 * shape whether it is food or a drink. Apps save the words below; only this folder knows the colours.
 */
export type FoodKind = 'carbs' | 'protein' | 'vegetables' | 'fruit' | 'dairy' | 'sweets' | 'plain'
/** Food is on a plate, a drink in a cup. */
export type ServedIn = 'plate' | 'cup'

/** What the drawing needs to know about one part of a meal. */
export type FoodLookPart = {
  kind: FoodKind
  servedIn: ServedIn
  /** Null when nobody measured it, as for a food typed in by hand. */
  grams: number | null
}

export const FOOD_KIND_LABELS: Record<FoodKind, string> = {
  carbs: 'Rice, noodles, bread',
  protein: 'Meat, fish, egg, tofu',
  vegetables: 'Vegetables',
  fruit: 'Fruit',
  dairy: 'Milk, cheese, yoghurt',
  sweets: 'Sweets, pastries, sauces',
  plain: 'Water, tea, soup',
}

export const SERVED_IN_LABELS: Record<ServedIn, string> = {
  plate: 'Food',
  cup: 'Drink',
}

/** The kinds a drawing counts, always in this order. Water, tea and soup are left out. */
export const COUNTED_KINDS = [
  'carbs',
  'protein',
  'vegetables',
  'fruit',
  'dairy',
  'sweets',
] as const satisfies readonly FoodKind[]

export const foodKindColor = (kind: FoodKind) => `var(--food-${kind})`

/** Smallest slice drawn, so a little cucumber can still be seen. */
const MIN_SHARE = 0.09

/**
 * Each kind's share of the weight, in the fixed order, adding up to 1. Parts nobody weighed count
 * as equal. Empty when there is nothing but water, tea or soup.
 */
export const kindShares = (parts: readonly FoodLookPart[]) => {
  const isWeighed = parts.every((part) => part.grams !== null && part.grams > 0)
  const totals = new Map<FoodKind, number>()
  for (const part of parts) {
    if (part.kind === 'plain') continue
    totals.set(part.kind, (totals.get(part.kind) ?? 0) + (isWeighed ? (part.grams ?? 1) : 1))
  }
  const whole = [...totals.values()].reduce((sum, value) => sum + value, 0)
  const raised = COUNTED_KINDS.flatMap((kind) => {
    const value = totals.get(kind)
    return value ? [{ kind, share: Math.max(MIN_SHARE, value / whole) }] : []
  })
  const sum = raised.reduce((total, slice) => total + slice.share, 0)
  return raised.map(({ kind, share }) => ({ kind, share: share / sum }))
}

/** "Rice, noodles, bread; Vegetables", for people who can't see the colours. */
export const describeKinds = (parts: readonly FoodLookPart[]) =>
  kindShares(parts)
    .map(({ kind }) => FOOD_KIND_LABELS[kind])
    .join('; ')
