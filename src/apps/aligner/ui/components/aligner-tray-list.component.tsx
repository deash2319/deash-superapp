import {
  trayColour,
  trayRecaps,
  type CalendarInput,
  type TrayRecap,
} from '../../domain/aligner-calendar.entity'
import { trayInfo } from '../../domain/aligner-treatment.entity'
import { AlignerTrayCount } from './aligner-tray-count.component'

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** `1280` minutes → `21.3h a day`. */
export const formatDailyAverage = (minutes: number) => `${(minutes / 60).toFixed(1)}h a day`

/** How a finished tray went: its days, the days on goal and the daily average, as parts. */
export const recapParts = ({ daysWorn, daysOnGoal, averageMinutes }: TrayRecap) =>
  averageMinutes === null
    ? { days: plural(daysWorn, 'day'), average: 'Nothing logged' }
    : {
        days: `${plural(daysWorn, 'day')} · ${daysOnGoal} on goal`,
        average: formatDailyAverage(averageMinutes),
      }

type AlignerTrayListProps = {
  input: CalendarInput
  /** Left out while viewing someone else's treatment, so the total can't be changed. */
  onChangeTotal?: (by: number) => void
}

const row = 'flex items-center gap-3 py-2'

/** The tray in use, then how each earlier tray went, newest first, and the total trays. */
export const AlignerTrayList = ({ input, onChangeTotal }: AlignerTrayListProps) => {
  const { treatment, now } = input
  const tray = trayInfo(treatment, now)
  const recaps = trayRecaps(input).filter(({ tray: number }) => number !== treatment.currentTray)

  const dot = (number: number) => (
    <span
      aria-hidden
      data-tray-colour={trayColour(number)}
      className="size-3 shrink-0 rounded-full bg-(--tray-full)"
    />
  )

  return (
    <section
      aria-label="Your trays"
      className="flex flex-col gap-1 rounded-lg border bg-card p-4 text-card-foreground"
    >
      <h2 className="type-heading">Your trays</h2>
      <ul className="flex flex-col divide-y">
        <li className={row}>
          {dot(treatment.currentTray)}
          <span className="font-semibold">Tray {treatment.currentTray}</span>
          <span className="flex-1 type-caption">
            Day {tray.day} of {tray.plannedDays}
          </span>
          <span className="type-caption font-medium">In now</span>
        </li>
        {recaps.map((recap) => {
          const { days, average } = recapParts(recap)
          return (
            <li key={recap.tray} className={row}>
              {dot(recap.tray)}
              <span className="font-semibold">Tray {recap.tray}</span>
              <span className="flex-1 type-caption">{days}</span>
              <span className="type-caption">{average}</span>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-col gap-3 border-t pt-3">
        <AlignerTrayCount treatment={treatment} onChange={onChangeTotal} />
      </div>
    </section>
  )
}
