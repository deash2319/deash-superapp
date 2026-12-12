import '@/apps/calendar/calendar.theme.css'
import { calendarManifest } from '@/apps/calendar'
import { appMetadata } from '@/lib/app-metadata'
import { AllAppsLink } from '@/lib/ui/all-apps-link'
import { AppTheme } from '@/lib/ui/app-theme'

export const metadata = appMetadata(calendarManifest)

const CalendarLayout = ({ children }: LayoutProps<'/calendar'>) => (
  <AppTheme slug="calendar">
    {children}
    <AllAppsLink />
  </AppTheme>
)

export default CalendarLayout
