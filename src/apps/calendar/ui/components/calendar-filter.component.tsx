'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { sortBadges } from '../../domain/calendar-badge.entity'
import {
  CalendarFilterContext,
  useCalendarFilter,
  type CalendarFilter,
} from '../hooks/use-calendar-filter.hook'
import { useCalendarStore } from '../hooks/use-calendar-store.hook'
import { cn } from '@/lib/utils'
import { CalendarBadgeDot } from './calendar-badge-dot.component'

/** Keeps which badges are turned off while the calendar is open, for every view. */
export const CalendarFilterProvider = ({ children }: { children: ReactNode }) => {
  const { data } = useCalendarStore()
  const [turnedOff, setTurnedOff] = useState<readonly string[]>([])
  const badgeIds = data.badges.map((badge) => badge.id).join(' ')

  const filter = useMemo<CalendarFilter>(() => {
    const known = badgeIds.split(' ')
    const settle = (ids: readonly string[]) =>
      // With every badge off there would be nothing to see, so that shows all.
      known.every((id) => ids.includes(id)) ? [] : ids
    return {
      hiddenIds: turnedOff,
      toggle: (id) =>
        setTurnedOff((off) =>
          settle(off.includes(id) ? off.filter((o) => o !== id) : [...off, id]),
        ),
      show: (id) => setTurnedOff((off) => (off.includes(id) ? off.filter((o) => o !== id) : off)),
      showAll: () => setTurnedOff([]),
    }
  }, [turnedOff, badgeIds])

  return <CalendarFilterContext.Provider value={filter}>{children}</CalendarFilterContext.Provider>
}

/** Who events are for, in the header. Tap one to hide or show their events. */
export const CalendarBadgeFilter = ({ className }: { className?: string }) => {
  const { data } = useCalendarStore()
  const { hiddenIds, toggle } = useCalendarFilter()
  return (
    <div
      role="group"
      aria-label="Show events for"
      className={cn('flex items-center gap-1.5', className)}
    >
      {sortBadges(data.badges).map((badge) => {
        const isOn = !hiddenIds.includes(badge.id)
        return (
          <button
            key={badge.id}
            type="button"
            aria-pressed={isOn}
            onClick={() => toggle(badge.id)}
            className={cn(
              'flex min-h-11 items-center rounded-full text-[0.8125rem] font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              !isOn && 'text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border pr-3.5 pl-3',
                isOn ? 'bg-popover' : 'border-dashed bg-transparent line-through',
              )}
            >
              {isOn ? (
                <CalendarBadgeDot badge={badge} />
              ) : (
                <span aria-hidden className="size-2.5 rounded-full border border-current" />
              )}
              <span className="max-w-24 truncate">{badge.name}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

const listed = new Intl.ListFormat('en-GB', { type: 'conjunction' })

/** Says that something is hidden, so a plan is not missed for it. */
export const CalendarFilterLine = ({ className }: { className?: string }) => {
  const { data } = useCalendarStore()
  const { hiddenIds, showAll } = useCalendarFilter()
  const names = sortBadges(data.badges)
    .filter((badge) => !hiddenIds.includes(badge.id))
    .map((badge) => badge.name)
  return (
    <div role="status" className={cn(hiddenIds.length > 0 && className)}>
      {hiddenIds.length > 0 && (
        <p className="flex min-h-11 items-center gap-1 text-sm">
          Showing {listed.format(names)}
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={showAll}
            className="min-h-11 rounded-md px-1 font-medium underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Show all
          </button>
        </p>
      )}
    </div>
  )
}
