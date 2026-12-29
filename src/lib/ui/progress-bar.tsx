import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

type ProgressBarProps = {
  /** What is progressing, for screen readers. */
  label: string
  value: number
  /** What `value` counts up to; 100 when it is already a percentage. */
  max?: number
  /** The empty part: its height and colour. */
  className?: string
  style?: CSSProperties
  /** The filled part: its colour. */
  barClassName?: string
  barStyle?: CSSProperties
}

/** How full the bar is, never past its end. */
export const filledPercent = (value: number, max: number) =>
  max > 0 ? Math.min(Math.max((value / max) * 100, 0), 100) : 0

/** A bar that fills from the left. The colours come from the caller, in the app's own tokens. */
export const ProgressBar = ({
  label,
  value,
  max = 100,
  className,
  style,
  barClassName,
  barStyle,
}: ProgressBarProps) => (
  <div
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={Math.round(max)}
    aria-valuenow={Math.round(value)}
    className={cn('h-2 overflow-hidden rounded-full', className)}
    style={style}
  >
    <div
      className={cn('h-full rounded-full', barClassName)}
      style={{ ...barStyle, width: `${filledPercent(value, max)}%` }}
    />
  </div>
)
