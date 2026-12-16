import { MacrosTodayScreen } from '@/apps/macros'

type MacrosPageProps = { searchParams: Promise<{ day?: string | string[] }> }

/** Today, opened on the day in `?day=` when Week links to one. */
const MacrosPage = async ({ searchParams }: MacrosPageProps) => {
  const { day } = await searchParams
  return <MacrosTodayScreen day={typeof day === 'string' ? day : undefined} />
}

export default MacrosPage
