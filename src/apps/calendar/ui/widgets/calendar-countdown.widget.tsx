import { getWidgetDay } from '@/lib/hub-widgets/hub-widget-day'
import type { HubWidget } from '@/lib/hub-widgets/hub-widget.types'
import { countdownChoices } from '../../domain/calendar-upcoming.entity'
import { loadCalendarRead } from '../../server/calendar-read.queries'
import { CalendarCountdown } from '../components/calendar-countdown.component'
import { CalendarCountdownPicker } from '../components/calendar-countdown-picker.component'

const readChoices = async () => {
  const { today, timeZone } = await getWidgetDay()
  const { events } = await loadCalendarRead(timeZone)
  return countdownChoices(events, today, timeZone)
}

export const calendarCountdownWidget: HubWidget = {
  id: 'calendar.countdown',
  name: 'Countdown',
  description: 'Days to one event you pick from Calendar.',
  group: 'numbers',
  sizes: ['medium', 'small'],
  Body: async () => <CalendarCountdown choices={await readChoices()} />,
  Settings: async () => <CalendarCountdownPicker choices={await readChoices()} />,
}
