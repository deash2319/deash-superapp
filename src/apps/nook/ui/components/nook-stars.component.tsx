import { StarIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { starsLabel } from '../../domain/nook-review.entity'

const STARS = [1, 2, 3, 4, 5]

const Row = ({ halfStars, size }: { halfStars: number | null; size: string }) =>
  STARS.map((star) => {
    const filled = Math.min(1, Math.max(0, (halfStars ?? 0) / 2 - (star - 1)))
    return (
      <span key={star} className={cn('relative block', size)}>
        <StarIcon className="size-full fill-current stroke-none opacity-25" />
        <span
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: `${filled * 100}%` }}
        >
          <StarIcon className={cn('max-w-none fill-current stroke-none', size)} />
        </span>
      </span>
    )
  })

/** A rating, to look at. */
export const NookStars = ({ halfStars }: { halfStars: number | null }) => (
  <span role="img" aria-label={starsLabel(halfStars)} className="flex w-fit gap-px">
    <Row halfStars={halfStars} size="size-3.5" />
  </span>
)

type NookStarsInputProps = { value: number | null; onChange: (halfStars: number | null) => void }

/**
 * A rating to give: tap or slide along the stars, in halves. Under the fingers it is a range
 * input, so the arrow keys and screen readers work too; all the way left is no rating.
 */
export const NookStarsInput = ({ value, onChange }: NookStarsInputProps) => (
  <span className="relative flex w-fit rounded-md focus-within:ring-3 focus-within:ring-current/50">
    <Row halfStars={value} size="size-11" />
    <input
      type="range"
      min={0}
      max={10}
      step={1}
      value={value ?? 0}
      aria-label="Stars"
      aria-valuetext={starsLabel(value)}
      onChange={(event) => onChange(Number(event.target.value) || null)}
      className="nook-stars-range absolute inset-0 size-full cursor-pointer opacity-0"
    />
  </span>
)
