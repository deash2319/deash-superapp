import { AlignerTodayScreen } from '@/apps/aligner'

type AlignerTodayPageProps = { searchParams: Promise<{ day?: string | string[] }> }

/**
 * Today, opened on the day in `?day=` when the calendar links to one. The key starts the screen
 * afresh when the day changes, so the Today tab shows today again after a day was opened.
 */
const AlignerTodayPage = async ({ searchParams }: AlignerTodayPageProps) => {
  const { day: dayParam } = await searchParams
  const day = typeof dayParam === 'string' ? dayParam : undefined
  return <AlignerTodayScreen key={day ?? 'today'} day={day} />
}

export default AlignerTodayPage
