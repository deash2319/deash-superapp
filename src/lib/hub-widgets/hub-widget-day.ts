import 'server-only'
import { connection } from 'next/server'
import { cache } from 'react'
import { getPhoneTimeZone } from '@/lib/time-zone/phone-time-zone'
import { wallClockIn } from '@/lib/time-zone/wall-clock'

/** Used on a first visit, before the browser has said where it is. It then asks again. */
const HOME_TIME_ZONE = 'Asia/Singapore'

export type WidgetDay = {
  now: Date
  timeZone: string
  /** `YYYY-MM-DD` where the person is. */
  today: string
}

/** The moment and the day a widget reads for, one for the whole page so no two disagree. */
export const getWidgetDay = cache(async (): Promise<WidgetDay> => {
  await connection()
  const timeZone = (await getPhoneTimeZone()) ?? HOME_TIME_ZONE
  const now = new Date()
  return { now, timeZone, today: wallClockIn(timeZone, now).slice(0, 10) }
})
