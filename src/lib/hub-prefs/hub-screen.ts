import 'server-only'
import { cookies } from 'next/headers'
import { HUB_SCREEN_COOKIE } from './hub-screen-browser'
import { hubScreenSchema, type HubScreen } from './hub-prefs.entity'

/**
 * Which screen the page is for, from the cookie the browser keeps. Phone on a first visit: it is
 * the narrow layout, and `HubScreenSync` corrects it as soon as the page runs.
 */
export const getHubScreen = async (): Promise<HubScreen> => {
  const parsed = hubScreenSchema.safeParse((await cookies()).get(HUB_SCREEN_COOKIE)?.value)
  return parsed.success ? parsed.data : 'phone'
}
