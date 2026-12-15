import 'server-only'
import { cookies } from 'next/headers'
import { TIME_ZONE_COOKIE } from './time-zone.constants'

export { TIME_ZONE_COOKIE }

// Real zone names are short; anything longer is not worth asking Intl about.
const MAX_ZONE_LENGTH = 64

const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/**
 * The phone's time zone from the `tz` cookie, or null on a first visit or an unknown zone. Apps
 * whose first screen depends on "today" load from the browser instead when it is null.
 */
export const getPhoneTimeZone = async (): Promise<string | null> => {
  const zone = (await cookies()).get(TIME_ZONE_COOKIE)?.value
  if (!zone || zone.length > MAX_ZONE_LENGTH || !isTimeZone(zone)) return null
  return zone
}
