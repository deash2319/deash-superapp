'use client'

import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import { HubWidgetCard } from '@/lib/hub-widgets/hub-widget-card'
import { createLiveCalendarBackend } from '../../server/calendar-live.backend'
import type { CalendarBackend, CalendarData } from '../../server/calendar.container'
import { CalendarQuickAdd } from './calendar-quick-add.component'
import { CalendarStore } from './calendar-store.component'

type CalendarHubQuickAddProps = {
  /** The calendar as the server read it, so typing can start at once; null loads it here. */
  initial: CalendarData | null
  /** Where it is saved; tests pass a stand-in. */
  backend?: CalendarBackend
}

const subscribe = () => () => {}

/**
 * Calendar's own quick add on the hub: the same box, the same AI, the same "check before anything
 * changes" and Undo, on a store of its own. Once something is kept, the page is read again so the
 * other widgets show it. Days follow the phone's clock, so it is drawn in the browser only.
 */
export const CalendarHubQuickAdd = ({ initial, backend }: CalendarHubQuickAddProps) => {
  const router = useRouter()
  const isInBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const [live] = useState(() => backend ?? createLiveCalendarBackend())
  return (
    <HubWidgetCard title="Add to Calendar" className="calendar-on-hub">
      {isInBrowser ? (
        <CalendarStore live={live} initial={initial} onSaved={() => router.refresh()}>
          <CalendarQuickAdd className="p-0 pt-3" />
        </CalendarStore>
      ) : (
        // As tall as the box and its badges, so nothing moves when they come.
        <div className="h-28" />
      )}
    </HubWidgetCard>
  )
}
