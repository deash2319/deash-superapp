import { useMemo, useReducer, type ReactNode } from 'react'
import {
  calendarReducer,
  CalendarStoreContext,
  type CalendarAction,
  type CalendarData,
} from './hooks/use-calendar-store.hook'

/** Gives a screen under test the same store the shell gives it, without routing. */
type CalendarTestStoreProps = { data: CalendarData; now: Date; children: ReactNode }

export const CalendarTestStore = ({ data, now, children }: CalendarTestStoreProps) => {
  const [state, dispatch] = useReducer(calendarReducer, data)
  const store = useMemo(() => {
    const save = async (action: CalendarAction) => {
      dispatch(action)
      return { ok: true, value: undefined } as const
    }
    return { data: state, dispatch, save, now }
  }, [state, now])
  return <CalendarStoreContext.Provider value={store}>{children}</CalendarStoreContext.Provider>
}
