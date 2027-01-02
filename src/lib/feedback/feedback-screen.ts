// Remembers the last screen seen in each app, so a note written from Settings is filed
// against the screen the person was just looking at.
const keyFor = (appSlug: string) => `feedback-last-screen:${appSlug}`

// Kept between visits: the hub files a new note against the app opened last on this device.
const LAST_APP_KEY = 'feedback-last-app'

const isSettings = (path: string) => /\/settings\/?$/.test(path)

export const rememberScreen = (appSlug: string, path: string) => {
  localStorage.setItem(LAST_APP_KEY, appSlug)
  if (!isSettings(path)) sessionStorage.setItem(keyFor(appSlug), path)
}

/** The last screen seen in the app this session, or null when Settings was opened first. */
export const lastScreen = (appSlug: string) => sessionStorage.getItem(keyFor(appSlug))

/** The app opened last on this device, or null when none was. */
export const lastApp = () => localStorage.getItem(LAST_APP_KEY)

export type FeedbackScreen = { path: string; label: string }

/**
 * The listed screen a path belongs to (the longest matching prefix), or null for the whole app.
 * @example closestScreen([{ path: '/aligner/photos', … }], '/aligner/photos/compare') // that one
 */
export const closestScreen = (screens: readonly FeedbackScreen[], path: string | null) => {
  if (path === null) return null
  const matches = screens.filter(
    (screen) => path === screen.path || path.startsWith(`${screen.path}/`),
  )
  const [longest] = matches.sort((a, b) => b.path.length - a.path.length)
  return longest?.path ?? null
}
