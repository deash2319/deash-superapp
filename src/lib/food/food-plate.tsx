import { foodKindColor, kindShares, type FoodLookPart } from './food-look'

type Slice = ReturnType<typeof kindShares>[number]

const at = (angle: number, radius: number, x: number, y: number) =>
  `${(x + Math.cos(angle) * radius).toFixed(2)} ${(y + Math.sin(angle) * radius).toFixed(2)}`

/** The food on a plate: one rounded slice for each kind, from the top, clockwise. */
const Heap = ({ slices, x, y, r }: { slices: Slice[]; x: number; y: number; r: number }) => {
  const [only] = slices
  if (slices.length === 1 && only) {
    return <circle cx={x} cy={y} r={r * 0.86} fill={foodKindColor(only.kind)} />
  }
  const round = r * 0.16
  const gap = r * 0.07
  const outer = r - round / 2 - gap * 0.6
  const starts = slices.map((_, index) =>
    slices.slice(0, index).reduce((sum, slice) => sum + slice.share, 0),
  )
  return slices.map(({ kind, share }, index) => {
    const from = -Math.PI / 2 + (starts[index] ?? 0) * 2 * Math.PI
    const width = share * 2 * Math.PI
    const inset = Math.min(width * 0.3, (gap + round * 0.6) / outer)
    // The tip moves out along the slice's middle, so neighbours keep a gap between them.
    const tip = (gap + round * 0.62) / Math.max(0.45, Math.sin(Math.min(Math.PI, width) / 2))
    const isWide = width - 2 * inset > Math.PI ? 1 : 0
    return (
      <path
        key={kind}
        d={`M${at(from + width / 2, tip, x, y)}L${at(from + inset, outer, x, y)}A${outer} ${outer} 0 ${isWide} 1 ${at(from + width - inset, outer, x, y)}z`}
        fill={foodKindColor(kind)}
        stroke={foodKindColor(kind)}
        strokeWidth={round}
        strokeLinejoin="round"
      />
    )
  })
}

/** A glass filled from the bottom: what is in the drink, then the water or tea on top. */
const Cup = ({ parts, x, y, r }: { parts: FoodLookPart[]; x: number; y: number; r: number }) => {
  const top = y - r * 0.95
  const bottom = y + r * 0.95
  const wide = r * 0.72
  const narrow = r * 0.5
  const plain = parts.filter((part) => part.kind === 'plain')
  const weight = (list: FoodLookPart[]) => list.reduce((sum, part) => sum + (part.grams ?? 100), 0)
  const slices = kindShares(parts)
  const colored =
    slices.length === 0
      ? 0
      : plain.length === 0
        ? 1
        : Math.max(0.42, 1 - weight(plain) / weight(parts))
  const layers = [
    ...slices.map(({ kind, share }) => ({ kind, height: share * colored * 0.8 })),
    ...(colored < 1 ? [{ kind: 'plain' as const, height: (1 - colored) * 0.8 }] : []),
  ]
  const edge = (level: number) => ({
    y: bottom - (bottom - top) * level,
    half: narrow + (wide - narrow) * level - 1.4,
  })
  return (
    <>
      <path
        d={`M${x - wide} ${top}L${x - narrow} ${bottom}H${x + narrow}L${x + wide} ${top}z`}
        fill="var(--food-dish)"
        stroke="var(--food-dish-edge)"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      {layers.map(({ kind, height }, index) => {
        const start = 0.05 + layers.slice(0, index).reduce((sum, layer) => sum + layer.height, 0)
        const low = edge(start)
        const high = edge(start + height)
        return (
          <path
            key={kind}
            d={`M${x - low.half} ${low.y}L${x - high.half} ${high.y}H${x + high.half}L${x + low.half} ${low.y}z`}
            fill={foodKindColor(kind)}
          />
        )
      })}
    </>
  )
}

/** The small glass beside a plate: how big it is, and where it stands, as shares of the plate. */
const GLASS = { r: 0.56, x: 0.95, y: 0.42 }

/** How far to the right a meal's drawing reaches, in plate radii: more with a glass beside it. */
export const foodReach = (parts: readonly FoodLookPart[] | null) => {
  const drinks = parts?.filter((part) => part.servedIn === 'cup').length ?? 0
  return drinks > 0 && drinks < (parts?.length ?? 0) ? GLASS.x + GLASS.r * 0.76 : 1
}

type FoodPlateProps = { parts: readonly FoodLookPart[] | null; x: number; y: number; r: number }

/**
 * A meal as a small drawing, for use inside an `<svg>`: food on a plate, a drink as a glass, and a
 * small glass beside the plate when there was both. A meal whose parts nobody recorded is an empty
 * plate with a question mark.
 */
export const FoodPlate = ({ parts, x, y, r }: FoodPlateProps) => {
  if (!parts || parts.length === 0) {
    return (
      <g data-food="unknown">
        <circle
          cx={x}
          cy={y}
          r={r}
          fill="var(--food-dish)"
          stroke="var(--food-dish-edge)"
          strokeWidth={1.4}
          strokeDasharray="3 3"
        />
        <text x={x} y={y + r * 0.32} textAnchor="middle" fontSize={r * 0.9} fill="var(--food-ink)">
          ?
        </text>
      </g>
    )
  }
  const drink = parts.filter((part) => part.servedIn === 'cup')
  const dish = parts.filter((part) => part.servedIn !== 'cup')
  if (dish.length === 0) {
    return (
      <g data-food="cup">
        <Cup parts={drink} x={x} y={y} r={r} />
      </g>
    )
  }
  const slices = kindShares(dish)
  return (
    <g data-food="plate">
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="var(--food-dish)"
        stroke="var(--food-dish-edge)"
        strokeWidth={1.2}
      />
      {/* Clear soup isn't counted as a kind, but on its own it must not look like an empty plate. */}
      {slices.length === 0 && <circle cx={x} cy={y} r={r * 0.74} fill={foodKindColor('plain')} />}
      <Heap slices={slices} x={x} y={y} r={r * 0.74} />
      {drink.length > 0 && (
        <Cup parts={drink} x={x + r * GLASS.x} y={y + r * GLASS.y} r={r * GLASS.r} />
      )}
    </g>
  )
}

type FoodIconProps = { parts: readonly FoodLookPart[] | null; size: number; className?: string }

/** The same drawing on its own, for a list or a card. Decorative: the meal's name says what it is. */
export const FoodIcon = ({ parts, size, className }: FoodIconProps) => (
  <svg
    aria-hidden
    viewBox="0 0 58 50"
    width={size * 1.16}
    height={size}
    className={className ?? 'shrink-0'}
  >
    <FoodPlate parts={parts} x={25} y={25} r={21} />
  </svg>
)
