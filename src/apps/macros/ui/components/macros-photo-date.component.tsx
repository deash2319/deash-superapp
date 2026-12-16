'use client'

import { CalendarClockIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'
import { formatDayTitle, type DateKey } from '../../domain/macros-day.entity'

const TIME = new Intl.DateTimeFormat('en-SG', { hour: 'numeric', minute: '2-digit' })

/** "today", "yesterday" or "on Mon, 14 Dec", to follow "Taken". */
const takenWhen = (title: string) =>
  title === 'Today' || title === 'Yesterday' ? title.toLowerCase() : `on ${title}`

type PhotoDateProps = {
  /** When the photo was taken. */
  takenAt: Date
  takenOn: DateKey
  /** The day the sheet was opened for. */
  dateKey: DateKey
  today: DateKey
  onUse: () => void
  onKeep: () => void
}

/**
 * A photo from the phone's photos taken on another day: offers to log it on that day. Nothing
 * moves until a button is tapped.
 */
export const MacrosPhotoDate = ({
  takenAt,
  takenOn,
  dateKey,
  today,
  onUse,
  onKeep,
}: PhotoDateProps) => {
  const takenDay = formatDayTitle(takenOn, today)
  return (
    <section
      aria-label="When the photo was taken"
      className="flex flex-col gap-3 rounded-lg bg-secondary p-3"
    >
      <p className="flex items-start gap-2 text-sm">
        <CalendarClockIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          Taken {takenWhen(takenDay)} at {TIME.format(takenAt)}. Log it on that day?
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" onClick={onUse}>
          Log on {takenDay}
        </Button>
        <Button type="button" variant="secondary" onClick={onKeep}>
          Keep {formatDayTitle(dateKey, today)}
        </Button>
      </div>
    </section>
  )
}
