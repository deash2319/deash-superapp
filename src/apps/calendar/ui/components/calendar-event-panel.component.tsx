import type { CalendarEventEditor } from '../hooks/use-calendar-event-editor.hook'
import { SidePanel } from '@/lib/ui/side-panel'
import { cn } from '@/lib/utils'
import { CalendarEventView } from './calendar-event-view.component'

/** Where a panel goes: over the right column, or over the view where the window has no room for one. */
export const PANEL_PLACE =
  'absolute inset-y-0 right-0 z-20 max-h-none w-(--calendar-side) rounded-(--calendar-corner) border-border bg-popover text-popover-foreground shadow-xl min-[1240px]:shadow-none'

export const PANEL_TITLE = 'calendar-display text-base font-bold'

type CalendarEventPanelProps = { editor: CalendarEventEditor }

/** The laptop's side panel for an event: shows it, edits it, or deletes it. */
export const CalendarEventPanel = ({ editor }: CalendarEventPanelProps) =>
  editor.event &&
  editor.opened && (
    <SidePanel
      title={editor.title}
      focusKey={`${editor.event.id} ${editor.opened.day.getTime()}`}
      // A new event is for typing, so its title takes the focus.
      takesFocus={!editor.isAdding}
      onClose={() => editor.leave('close')}
      closesOnEscape
      askingAbout={editor.isAsking ? editor.about : null}
      onKeepEditing={editor.keepEditing}
      onDiscard={editor.discard}
      titleClassName={PANEL_TITLE}
      questionClassName="border-primary"
      className={cn(PANEL_PLACE, 'gap-4')}
    >
      <CalendarEventView editor={editor} isAskedHere={false} />
    </SidePanel>
  )
