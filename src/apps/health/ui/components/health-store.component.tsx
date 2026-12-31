'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { SheetsOnTheRight } from '@/lib/ui/sheet'
import { ErrorState, LoadingState } from '@/lib/ui/states'
import { useRefreshOnReturn } from '@/lib/ui/use-refresh-on-return.hook'
import { useToday } from '@/lib/ui/use-today.hook'
import { toDayKey, type DayKey } from '../../domain/health-day.entity'
import { ledgerOf } from '../../domain/health-log.entity'
import type { HealthStart, LoadHealth } from '../../domain/health-start.entity'
import { useHealthAnswers } from '../hooks/use-health-answers.hook'
import { HealthStoreContext, type AddFoodForm } from '../hooks/use-health-store.hook'

type HealthStoreProps = {
  /** What the layout read on the server (ADR-0015); null loads from the browser instead. */
  initial: HealthStart | null
  load: LoadHealth
  AddFood: AddFoodForm
  children: ReactNode
  /** A fixed day, for tests. */
  now?: Date
}

/**
 * Holds the numbers for This week and Trends. They are read again when the pages open, when the
 * laptop comes back, and after food is added here.
 */
export const HealthStoreProvider = ({
  initial,
  load,
  AddFood,
  children,
  now,
}: HealthStoreProps) => {
  const [start, setStart] = useState(initial)
  const [hasFailed, setHasFailed] = useState(false)
  const [adding, setAdding] = useState<DayKey | null>(null)
  const today = toDayKey(useToday(now, now !== undefined))
  const { answers, answer } = useHealthAnswers()
  const { readAgain } = useRefreshOnReturn({ read: load, show: setStart })

  const refresh = useCallback(async () => {
    setHasFailed(!(await readAgain()))
  }, [readAgain])

  useEffect(() => {
    // The layout stays put between pages, so what it read can be old by the time this opens.
    void Promise.resolve().then(refresh)
  }, [refresh])

  const store = useMemo(
    () =>
      start && {
        start,
        today,
        own: ledgerOf(start.own, today, answers),
        other: start.other && {
          name: start.other.name,
          ledger: ledgerOf(start.other, today),
        },
        answer,
        addFood: setAdding,
        refresh: () => void refresh(),
      },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `answer` only changes with `answers`
    [start, today, answers, refresh],
  )

  if (!store) {
    return hasFailed ? (
      <ErrorState
        title="Could not load your numbers"
        message="Check that you are signed in and online, then try again."
        onRetry={() => void refresh()}
      />
    ) : (
      <LoadingState />
    )
  }
  return (
    <HealthStoreContext value={store}>
      {children}
      {adding && (
        <SheetsOnTheRight>
          <AddFood
            day={adding}
            onClose={() => {
              setAdding(null)
              void refresh()
            }}
          />
        </SheetsOnTheRight>
      )}
    </HealthStoreContext>
  )
}
