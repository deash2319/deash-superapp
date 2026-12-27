import { useEffect, useState } from 'react'

const CHECK_MS = 60_000

/**
 * Today, moved on when the day changes. A phone keeps an app open for days, and pauses its timers
 * in the background, so this looks at the clock every minute and each time the app is shown again.
 * It gives back the same Date all day, so it does not make a screen render every minute.
 *
 * @param start What to open on: the phone's time as the server read it, or a test's fixed day.
 * @param isFixed Stay on `start` whatever the clock says, for tests and sample screens.
 */
export const useToday = (start?: Date | null, isFixed = false) => {
  const [today, setToday] = useState(() => start ?? new Date())

  useEffect(() => {
    if (isFixed) return
    const check = () => {
      const now = new Date()
      setToday((current) => (current.toDateString() === now.toDateString() ? current : now))
    }
    const checkWhenShown = () => {
      if (document.visibilityState === 'visible') check()
    }
    const timer = setInterval(check, CHECK_MS)
    document.addEventListener('visibilitychange', checkWhenShown)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', checkWhenShown)
    }
  }, [isFixed])

  return today
}
