import { useEffect } from 'react'
import { saveTimeZoneAction } from '../../server/calendar-data.actions'
import { browserTimeZone } from '../../server/calendar-live.backend'
import { useCalendarStore } from './use-calendar-store.hook'

/**
 * Saves this phone's time zone the first time Calendar opens in it, and again after a move or a
 * trip, so the daily summaries come at 7:30 AM and 9 PM where the person is. What was saved last
 * is remembered on the phone, so most openings save nothing. Sample data saves nothing.
 */
export const useCalendarTimeZone = (save = saveTimeZoneAction, timeZone = browserTimeZone) => {
  const { data, sample } = useCalendarStore()
  const isLive = !sample
  const { userId } = data

  useEffect(() => {
    if (!isLive) return
    const key = `calendar:time-zone:${userId}`
    const zone = timeZone()
    try {
      if (localStorage.getItem(key) === zone) return
      save(zone).then(
        (result) => {
          if (result.ok) localStorage.setItem(key, zone)
        },
        // Offline, say: the next opening tries again.
        () => {},
      )
    } catch {
      // Storage is blocked on this phone; the summaries keep the zone saved before.
    }
  }, [isLive, save, timeZone, userId])
}
