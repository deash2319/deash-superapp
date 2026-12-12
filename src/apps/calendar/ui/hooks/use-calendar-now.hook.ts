import { useEffect, useState } from 'react'

/** The time now, updated every minute so "Today" moves on at midnight. */
export const useCalendarNow = () => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}
