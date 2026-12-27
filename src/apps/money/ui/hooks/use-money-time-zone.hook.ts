import { useEffect } from 'react'
import type { Result } from '@/lib/result'
import type { MoneyError } from '../../domain/money.constants'

export type SaveTimeZone = (timeZone: string) => Promise<Result<null, MoneyError>>

const phoneTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

/**
 * Saves this phone's time zone the first time Money opens in it, and again after a move or a
 * trip, so card reminders come at 9 AM where the person is. What was saved last is remembered on
 * the phone, so most openings save nothing. With no `save` (sample data) nothing is saved.
 */
export const useMoneyTimeZone = (
  userId: string,
  save: SaveTimeZone | undefined,
  timeZone: () => string = phoneTimeZone,
) => {
  useEffect(() => {
    if (!save) return
    const key = `money:time-zone:${userId}`
    try {
      const zone = timeZone()
      if (localStorage.getItem(key) === zone) return
      save(zone).then(
        (result) => {
          if (result.ok) localStorage.setItem(key, zone)
        },
        // Offline, say: the next opening tries again.
        () => {},
      )
    } catch {
      // Storage is blocked on this phone; reminders keep the zone saved before.
    }
  }, [save, timeZone, userId])
}
