import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { calendarManifest } from './calendar.manifest'
import { createCalendarAssistantSource } from './server/calendar.assistant'
import { calendarQuickAddWidget } from './ui/widgets/calendar-quick-add.widget'
import { calendarNextEventWidget } from './ui/widgets/calendar-next-event.widget'
import { calendarNextDaysWidget } from './ui/widgets/calendar-next-days.widget'
import { calendarCountdownWidget } from './ui/widgets/calendar-countdown.widget'

export { calendarManifest }
export const calendarAssistantSource = createCalendarAssistantSource(calendarManifest)
/** What Calendar offers the hub's home page (ADR-0025). */
export const calendarWidgets: readonly HubWidget[] = [
  calendarQuickAddWidget,
  calendarNextEventWidget,
  calendarNextDaysWidget,
  calendarCountdownWidget,
]
export { loadCalendarStart } from './server/calendar.queries'
export { runCalendarSummary } from './server/calendar.summaries'
export { CalendarShell } from './ui/components/calendar-shell.component'
export { CalendarAgendaScreen } from './ui/screens/calendar-agenda.screen'
export { CalendarMonthScreen } from './ui/screens/calendar-month.screen'
export { CalendarSettingsScreen } from './ui/screens/calendar-settings.screen'
export { CalendarWeekScreen } from './ui/screens/calendar-week.screen'
