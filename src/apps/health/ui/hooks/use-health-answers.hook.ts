import { useState } from 'react'
import type { DayKey } from '../../domain/health-day.entity'
import type { DayAnswer, DayAnswers } from '../../domain/health-log.entity'

const KEY = 'health:day-answers'

const read = (): DayAnswers => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (typeof saved !== 'object' || saved === null) return {}
    return Object.fromEntries(
      Object.entries(saved).filter(([, answer]) => answer === 'all' || answer === 'out'),
    ) as DayAnswers
  } catch {
    return {}
  }
}

/**
 * What the person said about days that looked half logged: "that was everything" or "leave it
 * out". Kept in this browser only, for now.
 */
export const useHealthAnswers = () => {
  const [answers, setAnswers] = useState(read)
  const answer = (day: DayKey, said: DayAnswer | null) => {
    const next = { ...answers, [day]: said ?? undefined }
    setAnswers(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Private windows can refuse: the answer then lasts until the page closes.
    }
  }
  return { answers, answer }
}
