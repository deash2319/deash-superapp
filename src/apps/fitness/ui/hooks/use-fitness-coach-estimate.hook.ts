import { useState } from 'react'
import { useFitnessStore } from './use-fitness-store.hook'

/** Asks the coach for one workout's active calories, and keeps its one-line reason to show. */
export const useCoachEstimate = () => {
  const { ask } = useFitnessStore()
  const [note, setNote] = useState('')
  const [isEstimating, setIsEstimating] = useState(false)

  const estimate = async (workoutId: string) => {
    setIsEstimating(true)
    const answer = await ask((app) => app.estimateCalories(workoutId))
    setIsEstimating(false)
    setNote(answer?.note ?? '')
  }

  return { note, isEstimating, estimate, clear: () => setNote('') }
}
