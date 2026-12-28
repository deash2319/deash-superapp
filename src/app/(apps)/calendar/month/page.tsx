import { CalendarMonthScreen } from '@/apps/calendar'

type CalendarMonthPageProps = { searchParams: Promise<{ day?: string | string[] }> }

/** The month, opened on the day in `?day=` when the hub links to one. */
const CalendarMonthPage = async ({ searchParams }: CalendarMonthPageProps) => {
  const { day } = await searchParams
  return <CalendarMonthScreen day={typeof day === 'string' ? day : undefined} />
}

export default CalendarMonthPage
