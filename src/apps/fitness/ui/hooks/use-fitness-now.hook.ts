import { useEffect, useState } from 'react'

/** The current time; a separate function so the store and tests share one clock. */
export const readNow = () => new Date()

/** The current time, updated every `everyMs` so durations stay current. */
export const useNow = (everyMs = 30_000) => {
  const [now, setNow] = useState(readNow)
  useEffect(() => {
    const id = setInterval(() => setNow(readNow()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}
