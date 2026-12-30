'use client'

import type { CalendarEventEditor } from '../hooks/use-calendar-event-editor.hook'
import { Sheet } from '@/lib/ui/sheet'
import { CalendarEventView } from './calendar-event-view.component'

type CalendarEventSheetProps = { editor: CalendarEventEditor }

/** The phone's sheet for an event: shows it, edits it, or deletes it. */
export const CalendarEventSheet = ({ editor }: CalendarEventSheetProps) =>
  editor.event && (
    <Sheet open onOpenChange={(open) => !open && editor.leave('close')} title={editor.title}>
      <CalendarEventView editor={editor} isAskedHere />
    </Sheet>
  )
