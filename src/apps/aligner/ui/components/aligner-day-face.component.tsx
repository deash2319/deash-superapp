import type { DayFace } from '../../domain/aligner-calendar.entity'

type AlignerDayFaceProps = { face: DayFace }

const EYES = (
  <>
    <circle cx="11" cy="12.5" r="1.7" fill="currentColor" stroke="none" />
    <circle cx="21" cy="12.5" r="1.7" fill="currentColor" stroke="none" />
  </>
)

/**
 * One day as a face: a grin for the goal met, a smile for up to 2h short, a sleepy face for
 * more. Colours come from the tray's `data-tray-colour` on a parent; the label is on the day.
 */
export const AlignerDayFace = ({ face }: AlignerDayFaceProps) => {
  const drawing = () => {
    switch (face) {
      case 'goal':
        return (
          <g className="text-(--tray-full-ink)" stroke="currentColor">
            <circle cx="16" cy="16" r="15" fill="var(--tray-full)" stroke="none" />
            {EYES}
            <path
              d="M8.5 17h15a7.5 7.5 0 0 1-15 0z"
              fill="var(--aligner-face-teeth)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M13.5 17v6.5M18.5 17v6.5" strokeWidth="1" />
          </g>
        )
      case 'close':
        return (
          <g className="text-(--tray-pale-ink)" stroke="currentColor">
            <circle cx="16" cy="16" r="15" fill="var(--tray-pale)" stroke="none" />
            {EYES}
            <path d="M10.5 18.5q5.5 5 11 0" fill="none" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )
      case 'short':
        return (
          <g className="text-(--aligner-face-short-ink)" stroke="currentColor">
            <circle cx="16" cy="16" r="15" fill="var(--aligner-face-short)" stroke="none" />
            <path d="M8.5 13h4M19.5 13h4" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M12.5 21h7" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )
      case 'today':
        return (
          <circle
            cx="16"
            cy="16"
            r="13.5"
            fill="none"
            stroke="var(--tray-full)"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        )
      default:
        return (
          <circle cx="16" cy="16" r="13.5" fill="none" stroke="var(--border)" strokeWidth="2" />
        )
    }
  }

  return (
    <svg aria-hidden viewBox="0 0 32 32" width="30" height="30" data-face={face}>
      {drawing()}
    </svg>
  )
}
