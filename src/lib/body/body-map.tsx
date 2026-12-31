import type { KeyboardEvent, SVGProps } from 'react'
import { partName, type BodyFeeling, type BodyPart, type BodySide } from './body-marks'
import { BODY_SHAPES, JOINT_DOTS, VIEW_BOXES, type BodyView } from './body-shapes'

/** How one part is drawn. Left out: the plain muscle colour. */
export type BodyPaint = Pick<
  SVGProps<SVGPathElement>,
  'fill' | 'fillOpacity' | 'stroke' | 'strokeWidth' | 'strokeDasharray'
>

export const FEELING_PAINT: Record<BodyFeeling, BodyPaint> = {
  good_sore: { fill: 'var(--body-good)' },
  too_sore: { fill: 'var(--body-sore)' },
  // Empty with a dashed edge: nothing was felt there.
  unworked: {
    fill: 'transparent',
    stroke: 'var(--foreground)',
    strokeWidth: 3,
    strokeDasharray: '9 7',
  },
  hurts: { fill: 'var(--body-hurt)' },
}

/** The same look as a small square, for legends and buttons. */
export const FeelingSwatch = ({ feeling }: { feeling: BodyFeeling }) => (
  <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0">
    <rect
      x="1"
      y="1"
      width="14"
      height="14"
      rx="4"
      {...FEELING_PAINT[feeling]}
      {...(feeling === 'unworked' ? { strokeWidth: 1.5, strokeDasharray: '3 2' } : {})}
    />
  </svg>
)

type BodyMapProps = {
  view: BodyView
  /** Names the drawing for screen readers. */
  label: string
  paint: (part: BodyPart, side: BodySide) => BodyPaint | null
  /** What a screen reader hears after a part's name, such as "good sore". */
  describe?: (part: BodyPart, side: BodySide) => string
  /** Given: every part is a button. */
  onPick?: (part: BodyPart, side: BodySide) => void
  onPoint?: (at: { part: BodyPart; side: BodySide } | null) => void
  className?: string
}

/**
 * The body from the front or the back, muscle by muscle. When it can be tapped, a wider
 * invisible edge around each part sits underneath, so small muscles are easy to hit.
 */
export const BodyMap = ({
  view,
  label,
  paint,
  describe,
  onPick,
  onPoint,
  className,
}: BodyMapProps) => {
  const named = new Set<string>()
  const pickProps = (part: BodyPart, side: BodySide) => ({
    onClick: onPick && (() => onPick(part, side)),
    onPointerEnter: onPoint && (() => onPoint({ part, side })),
    'data-part': part,
    'data-side': side,
  })
  const buttonProps = (part: BodyPart, side: BodySide) => {
    // An ankle is drawn as an ankle and a foot: only the first is reached by keyboard.
    const key = `${part}/${side}`
    const isFirst = !named.has(key)
    named.add(key)
    if (!onPick || !isFirst) return { 'aria-hidden': true }
    return {
      role: 'button',
      tabIndex: 0,
      'aria-label': [partName(part, side), describe?.(part, side)].filter(Boolean).join(', '),
      onFocus: onPoint && (() => onPoint({ part, side })),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onPick(part, side)
      },
    }
  }
  const look = (part: BodyPart, side: BodySide) => ({
    fill: 'var(--body-base)',
    ...paint(part, side),
    className:
      'transition-[fill] outline-none focus-visible:stroke-ring focus-visible:[stroke-width:6]' +
      (onPick ? ' cursor-pointer' : ''),
  })
  const shapes = BODY_SHAPES[view]
  const dots = view === 'front' ? JOINT_DOTS : []

  return (
    <svg
      viewBox={VIEW_BOXES[view]}
      role={onPick ? 'group' : 'img'}
      aria-label={label}
      className={className}
      onPointerLeave={onPoint && (() => onPoint(null))}
    >
      {onPick &&
        shapes.map(({ part, side, d }, index) =>
          part && side ? (
            <path
              key={`hit-${index}`}
              aria-hidden
              d={d}
              fill="none"
              stroke="transparent"
              strokeWidth={34}
              pointerEvents="stroke"
              {...pickProps(part, side)}
            />
          ) : null,
        )}
      {shapes.map(({ part, side, d }, index) =>
        part && side ? (
          <path
            key={index}
            d={d}
            {...look(part, side)}
            {...pickProps(part, side)}
            {...buttonProps(part, side)}
          />
        ) : (
          <path key={index} aria-hidden d={d} fill="var(--body-plain)" />
        ),
      )}
      {dots.map(({ part, side, cx, cy }) => (
        <circle
          key={`${part}-${side}`}
          cx={cx}
          cy={cy}
          r={15}
          {...look(part, side)}
          fill={paint(part, side)?.fill ?? 'var(--body-joint)'}
          {...pickProps(part, side)}
          {...buttonProps(part, side)}
        />
      ))}
    </svg>
  )
}
