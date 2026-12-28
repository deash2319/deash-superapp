'use client'

import { CalendarClockIcon } from 'lucide-react'
import { Button } from '@/lib/ui/button'

type AlignerPhotoDateProps = {
  /** The day the album photo was taken, as the app writes days ("Mon, 14 Dec"). */
  day: string
  /** The treatment week that day falls in. */
  week: number
  onUse: () => void
  onKeep: () => void
}

/**
 * An album photo taken on an earlier day: offers to save the check-in for that day, so it lands
 * in the right week and Compare dates it right. Nothing moves until a button is tapped.
 */
export const AlignerPhotoDate = ({ day, week, onUse, onKeep }: AlignerPhotoDateProps) => (
  <section
    aria-label="When the photo was taken"
    className="flex flex-col gap-3 rounded-lg bg-secondary p-3"
  >
    <p className="flex items-start gap-2 text-sm">
      <CalendarClockIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        Taken on {day}, in week {week}. Save these photos for that day?
      </span>
    </p>
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" onClick={onUse}>
        Use {day}
      </Button>
      <Button type="button" variant="secondary" onClick={onKeep}>
        Keep today
      </Button>
    </div>
  </section>
)
