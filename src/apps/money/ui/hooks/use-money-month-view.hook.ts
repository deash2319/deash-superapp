import { useState, useSyncExternalStore } from 'react'
import { MONTH_VIEWS, type MonthView } from '../../domain/money-month-view.entity'

/** Where this phone keeps the view of Record it showed last. */
export const MONTH_VIEW_KEY = 'money:month-view'

const [FIRST_VIEW] = MONTH_VIEWS

const readSaved = (): MonthView => {
  try {
    const saved = localStorage.getItem(MONTH_VIEW_KEY)
    return MONTH_VIEWS.find((view) => view === saved) ?? FIRST_VIEW
  } catch {
    // Storage is blocked on this phone, so it starts on the first one each time.
    return FIRST_VIEW
  }
}

// Only this page changes it, and that draws it again by itself.
const subscribe = () => () => {}

/** How Record shows the month, as it was left on this phone. The server draws the first view. */
export const useMonthView = () => {
  const saved = useSyncExternalStore(subscribe, readSaved, () => FIRST_VIEW)
  const [picked, setPicked] = useState<MonthView | null>(null)
  const setView = (view: MonthView) => {
    setPicked(view)
    try {
      localStorage.setItem(MONTH_VIEW_KEY, view)
    } catch {
      // It still changes until the page is closed.
    }
  }
  return { view: picked ?? saved, setView }
}
