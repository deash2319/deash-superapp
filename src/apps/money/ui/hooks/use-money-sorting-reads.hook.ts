import { useEffect } from 'react'
import type { SharedExpense } from '../../domain/money-shared-expense.entity'

/** A bill is sorted a few seconds after it is saved; then looked at less often, then no more. */
const WAITS_MS = [3_000, 4_000, 8_000, 15_000]

/**
 * While a bill waits to be sorted, reads again after a few seconds and whenever the person comes
 * back to the app, so that its category and icon show up by themselves.
 *
 * @param refresh Reads what is on the screen again. Keep it stable.
 */
export const useMoneySortingReads = (
  bills: readonly SharedExpense[],
  refresh: () => Promise<unknown>,
) => {
  const waiting = bills
    .filter(({ isToSort }) => isToSort)
    .map(({ id }) => id)
    .join()

  useEffect(() => {
    if (waiting === '') return
    let timer: ReturnType<typeof setTimeout> | undefined
    let isStopped = false
    const readLater = ([wait, ...rest]: readonly number[]) => {
      if (wait === undefined || isStopped) return
      timer = setTimeout(() => void refresh().then(() => readLater(rest)), wait)
    }
    const readOnReturn = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    readLater(WAITS_MS)
    document.addEventListener('visibilitychange', readOnReturn)
    return () => {
      isStopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', readOnReturn)
    }
  }, [waiting, refresh])
}
