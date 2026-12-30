import type { CalendarPanelState } from '../hooks/use-calendar-panel.hook'
import { CalendarDeleteRepeatSheet } from './calendar-delete-repeat-sheet.component'
import { CalendarEventSheet } from './calendar-event-sheet.component'

type CalendarSheetsProps = { panel: CalendarPanelState }

/** The phone's sheets for what a screen has open: an event, or the question over deleting a repeat. */
export const CalendarSheets = ({ panel }: CalendarSheetsProps) => (
  <>
    <CalendarEventSheet editor={panel.editor} />
    <CalendarDeleteRepeatSheet opened={panel.asked} onClose={panel.stopAsking} />
  </>
)
