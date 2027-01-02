import type { ReactNode } from 'react'
import { Card } from '@/lib/ui/card'
import { useMinWidth } from '@/lib/ui/use-min-width.hook'
import { cn } from '@/lib/utils'
import { SIDE_COLUMN_MIN_WIDTH } from '../../domain/calendar.constants'
import type { CalendarEventEditor } from '../hooks/use-calendar-event-editor.hook'
import { CalendarEventPanel } from './calendar-event-panel.component'
import { CalendarViewSwitch, type CalendarView } from './calendar-view-switch.component'

type CalendarDesktopViewProps = {
  view: CalendarView
  title: string
  /** Before the title: the arrows and the way back to today. */
  arrows?: ReactNode
  /** The view itself, which scrolls inside its own card. */
  children: ReactNode
  /** The right column (`SIDE_COLUMN_MIN_WIDTH`). */
  side: ReactNode
  /** In place of the right column where there is no room for it, lying over the view. */
  over?: ReactNode
  editor: CalendarEventEditor
}

/**
 * One of the laptop's views (ADR-0021): arrows, title and switch, then the view beside a right
 * column. An open event lies over that column, or over the view where the window has no room for it.
 */
export const CalendarDesktopView = ({
  view,
  title,
  arrows,
  children,
  side,
  over,
  editor,
}: CalendarDesktopViewProps) => {
  const isPanelOpen = editor.event !== null
  const hasSideColumn = useMinWidth(SIDE_COLUMN_MIN_WIDTH)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex min-h-11 items-center gap-1">
        {/* Before the title, so a longer or shorter name never moves them under the pointer. */}
        {arrows}
        <h2 className="calendar-display ml-2 text-[1.75rem] leading-tight font-bold tracking-tight first:ml-0">
          {title}
        </h2>
        <CalendarViewSwitch current={view} className="ml-auto" />
      </div>
      <div className="relative flex min-h-0 flex-1 gap-4 [--calendar-corner:1.125rem] [--calendar-side:21rem] min-[1240px]:[--calendar-side:clamp(17rem,22vw,21rem)]">
        <Card
          isDense
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-(--calendar-corner) border"
        >
          {children}
        </Card>
        {hasSideColumn ? (
          // An open event is over it: nothing behind it may show through or take the focus.
          <div
            className={cn('flex w-(--calendar-side) shrink-0 flex-col', isPanelOpen && 'invisible')}
          >
            {side}
          </div>
        ) : (
          over
        )}
        <CalendarEventPanel editor={editor} />
      </div>
    </div>
  )
}
