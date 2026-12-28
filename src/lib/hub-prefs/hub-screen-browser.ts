import { LAPTOP_QUERY, type HubScreen } from './hub-prefs.entity'

/** The cookie that tells the server which screen's widgets to send. */
export const HUB_SCREEN_COOKIE = 'hub-screen'
const COOKIE_OPTIONS = 'path=/; max-age=31536000; samesite=lax'

/** Marks a screen the person arranged, so the starting page never shows before it. */
export const customHomeKey = (screen: HubScreen) => `hub-home:${screen}`

export const storeHubScreen = (screen: HubScreen) => {
  document.cookie = `${HUB_SCREEN_COOKIE}=${screen}; ${COOKIE_OPTIONS}`
}

/** Remembers here whether this screen has its own arrangement, and tells `shell.theme.css`. */
export const markCustomHome = (screen: HubScreen, isCustom: boolean) => {
  if (isCustom) document.documentElement.setAttribute('data-hub-home', 'custom')
  else document.documentElement.removeAttribute('data-hub-home')
  try {
    if (isCustom) localStorage.setItem(customHomeKey(screen), '1')
    else localStorage.removeItem(customHomeKey(screen))
  } catch {
    // Storage is off: the starting page may show for a moment before the person's own.
  }
}

/**
 * A tiny script for the root layout's `<head>`: saves which screen this is in a cookie, as the
 * time zone is, and marks a home the person arranged. It never throws.
 */
export const hubScreenBootScript = () =>
  `(() => { try {
  const screen = matchMedia('${LAPTOP_QUERY}').matches ? 'laptop' : 'phone';
  document.cookie = '${HUB_SCREEN_COOKIE}=' + screen + '; ${COOKIE_OPTIONS}';
  if (localStorage.getItem('hub-home:' + screen)) document.documentElement.setAttribute('data-hub-home', 'custom');
} catch (error) {} })()`
