import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { FitnessFrame, loadFitnessStart } from '@/apps/fitness'

/**
 * The pages about training alone: Fitness's own screens on Fitness's own data (ADR-0028). A failed
 * read falls back to loading from the browser, with its own error state.
 */
const HealthTrainingLayout = async ({ children }: { children: ReactNode }) => {
  // Wait for a real request, as AppFrame does: the build's prerender is not a failed load.
  await connection()
  const initial = await loadFitnessStart().catch((error: unknown) => {
    console.error('health: training load failed', error instanceof Error ? error.message : error)
    return null
  })
  return <FitnessFrame initial={initial}>{children}</FitnessFrame>
}

export default HealthTrainingLayout
