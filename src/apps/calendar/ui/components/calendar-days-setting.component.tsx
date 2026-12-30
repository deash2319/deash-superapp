'use client'

import { HOLIDAYS_UNTIL } from '../../domain/calendar-holiday.entity'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { GlassPanel } from '@/lib/ui/glass-panel'

/** What the days themselves say: free evenings for who wants them, and how far the holidays go. */
export const CalendarDaysSetting = () => {
  const { data, dispatch } = useCalendarStore()
  return (
    <GlassPanel
      as="section"
      isFramed
      aria-labelledby="calendar-days-heading"
      className="flex flex-col gap-3 rounded-lg border p-4"
    >
      <h2 id="calendar-days-heading" className="type-heading">
        On each day
      </h2>
      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={data.viewSettings.showsFreeEvenings}
          onChange={(change) =>
            dispatch({
              type: 'saveViewSettings',
              change: { showsFreeEvenings: change.target.checked },
            })
          }
          className="size-5 accent-(--foreground)"
        />
        <span>
          <span className="block font-medium">Show free evenings</span>
          <span className="type-caption">
            Marks evenings from 7pm with nothing planned for either of you, in Week and Month. Only
            for you.
          </span>
        </span>
      </label>
      <p className="type-caption">Public holidays: until {HOLIDAYS_UNTIL}</p>
    </GlassPanel>
  )
}
