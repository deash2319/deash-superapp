import { TIME_ZONE_COOKIE } from './time-zone.constants'

/**
 * A tiny script for the root layout's `<head>`: saves the phone's time zone in a cookie, so the
 * server can work out "today" for the first screen (ADR-0015). It never throws.
 */
export const timeZoneBootScript = () =>
  `try{document.cookie='${TIME_ZONE_COOKIE}='+encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)+'; path=/; max-age=31536000; samesite=lax'}catch(e){}`
