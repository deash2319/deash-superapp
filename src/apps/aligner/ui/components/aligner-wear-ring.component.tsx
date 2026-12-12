import { formatHoursMinutes } from '../../domain/aligner-day.entity'
import { goalProgress } from '../../domain/aligner-wear-day.entity'

type AlignerWearRingProps = { wornMinutes: number; goalHours: number }

const RADIUS = 86
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** Today's wear time as a ring that fills up to the daily goal. */
export const AlignerWearRing = ({ wornMinutes, goalHours }: AlignerWearRingProps) => {
  const filled = goalProgress(wornMinutes, goalHours) * CIRCUMFERENCE
  return (
    <div className="relative mx-auto mt-4 size-50">
      <svg width="200" height="200" viewBox="0 0 200 200" aria-hidden>
        <circle
          cx="100"
          cy="100"
          r={RADIUS}
          fill="none"
          stroke="var(--aligner-track)"
          strokeWidth="12"
        />
        <circle
          cx="100"
          cy="100"
          r={RADIUS}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${CIRCUMFERENCE}`}
          transform="rotate(-90 100 100)"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold">{formatHoursMinutes(wornMinutes)}</span>
        <span className="type-caption">of {goalHours}h goal</span>
      </div>
    </div>
  )
}
