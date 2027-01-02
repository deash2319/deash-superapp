import { useCallback, useEffect, useRef } from 'react'
import type { MoneyContainer, MoneyOverview } from '../../server/money.container'

type MoneyReadsOptions = {
  app: MoneyContainer
  month: string
  today: Date
  /** `today` as `YYYY-MM-DD`: what was read for another day is no longer shown. */
  day: string
  show: (overview: MoneyOverview) => void
}

/**
 * Reads the month on screen. Bills are saved in the background, so reads overlap: an answer is
 * left out when a later read is already shown, or when the person has gone to another month, which
 * brings its own read.
 *
 * @returns a function that reads once and answers whether it could.
 */
export const useMoneyReads = ({ app, month, today, day, show }: MoneyReadsOptions) => {
  const reads = useRef({ started: 0, shown: 0 })
  const latest = useRef({ app, month, today, day, show })
  useEffect(() => {
    latest.current = { app, month, today, day, show }
  }, [app, month, today, day, show])

  return useCallback(async () => {
    const at = latest.current
    const read = (reads.current.started += 1)
    try {
      const overview = await at.app.getOverview({ month: at.month, today: at.today })
      const now = latest.current
      const isStillThere = now.app === at.app && now.month === at.month && now.day === at.day
      if (isStillThere && read > reads.current.shown) {
        reads.current.shown = read
        now.show(overview)
      }
      return true
    } catch (error) {
      console.error('money: read failed', error instanceof Error ? error.message : error)
      return false
    }
  }, [])
}
