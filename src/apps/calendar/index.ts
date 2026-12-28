import { calendarManifest } from './calendar.manifest'
import { createCalendarAssistantSource } from './server/calendar.assistant'

export { calendarManifest }
export const calendarAssistantSource = createCalendarAssistantSource(calendarManifest)
export { loadCalendarStart } from './server/calendar.queries'
export { runCalendarSummary } from './server/calendar.summaries'
export { CalendarShell } from './ui/components/calendar-shell.component'
export { CalendarAgendaScreen } from './ui/screens/calendar-agenda.screen'
export { CalendarMonthScreen } from './ui/screens/calendar-month.screen'
export { CalendarSettingsScreen } from './ui/screens/calendar-settings.screen'
export { CalendarWeekScreen } from './ui/screens/calendar-week.screen'
