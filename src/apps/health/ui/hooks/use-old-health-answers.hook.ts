import { useEffect, useRef } from 'react'
import type { DayKey } from '../../domain/health-day.entity'
import { needsLook, type DayAnswer, type Ledger } from '../../domain/health-log.entity'
import type { SaveDayAnswer } from '../../domain/health-start.entity'

const KEY = 'health:day-answers'

const readOld = (): [DayKey, DayAnswer][] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (typeof saved !== 'object' || saved === null) return []
    return Object.entries(saved).filter(([, said]) => said === 'all' || said === 'out')
  } catch {
    return []
  }
}

/**
 * Until 31 December 2026 answers about days were kept in the browser. This moves the ones found
 * there to the database, for days that still need one, then forgets them here.
 */
export const useOldHealthAnswers = (own: Ledger | null, answer: SaveDayAnswer) => {
  const hasMoved = useRef(false)
  useEffect(() => {
    if (!own || hasMoved.current) return
    hasMoved.current = true
    const old = readOld()
    if (old.length === 0) return
    const saves = old.filter(([day]) => needsLook(own, day)).map(([day, said]) => answer(day, said))
    void Promise.all(saves).then((saved) => {
      if (saved.every(Boolean)) localStorage.removeItem(KEY)
    })
  }, [own, answer])
}
