import { formatShortDuration } from '../../domain/aligner-day.entity'

type AlignerTimeLeftProps = {
  /** From `timeOutLeft`: below zero once today's time out is used up, null when not counted. */
  minutes: number | null
}

/** How much longer the aligners can be out today and still meet the goal. */
export const AlignerTimeLeft = ({ minutes }: AlignerTimeLeftProps) => {
  if (minutes === null) return null
  const text =
    minutes >= 0
      ? `${formatShortDuration(minutes)} of time out left today`
      : `${formatShortDuration(-minutes)} over today’s time out`
  return (
    <p className="mx-auto rounded-full bg-(--aligner-highlight-soft) px-4 py-1.5 text-center text-sm font-medium text-(--aligner-highlight-text)">
      {text}
    </p>
  )
}
