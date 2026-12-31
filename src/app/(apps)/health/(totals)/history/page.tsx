import { HealthFoodHistoryScreen } from '@/apps/health'
import { MacrosTrailScreen } from '@/apps/macros'

/** History opens on food; `?day=` opens one day. */
const HealthHistoryPage = async ({ searchParams }: PageProps<'/health/history'>) => {
  const { day } = await searchParams
  const isDay = typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
  return <HealthFoodHistoryScreen Trail={MacrosTrailScreen} day={isDay ? day : null} />
}

export default HealthHistoryPage
