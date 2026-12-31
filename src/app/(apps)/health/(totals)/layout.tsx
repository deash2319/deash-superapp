import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { HealthStoreProvider } from '@/apps/health'
import { answerDayAction, loadHealthAction } from '@/apps/health-actions'
import { loadHealthStart } from '@/apps/health-sources'
import { MacrosAddFood } from '@/apps/macros'

/**
 * This week and Trends: food and training put together (ADR-0028). Macros lends its form for
 * adding food, so there is one way to log a meal. A failed read opens on the page's own error.
 */
const HealthTotalsLayout = async ({ children }: { children: ReactNode }) => {
  // Wait for a real request, as AppFrame does: the build's prerender is not a failed load.
  await connection()
  const initial = await loadHealthStart().catch((error: unknown) => {
    console.error('health: first load failed', error instanceof Error ? error.message : error)
    return null
  })
  return (
    <HealthStoreProvider
      initial={initial}
      load={loadHealthAction}
      save={answerDayAction}
      AddFood={MacrosAddFood}
    >
      {children}
    </HealthStoreProvider>
  )
}

export default HealthTotalsLayout
