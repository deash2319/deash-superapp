import { useCallback, useState } from 'react'
import { z } from 'zod'

/** Where each exercise's chosen rest is kept on this phone. */
export const REST_LENGTHS_KEY = 'fitness-rest-lengths'

const lengthsSchema = z.record(z.string(), z.number().int().min(10).max(900))

const read = (): Record<string, number> => {
  try {
    const parsed = lengthsSchema.safeParse(
      JSON.parse(localStorage.getItem(REST_LENGTHS_KEY) ?? '{}'),
    )
    return parsed.success ? parsed.data : {}
  } catch {
    return {}
  }
}

/**
 * The rest length picked for each exercise, remembered on this phone, so a heavy squat keeps
 * its 3 minutes and curls their 1 minute without picking again every set.
 */
export const useRestLengths = () => {
  const [lengths, setLengths] = useState(read)
  const remember = useCallback((exerciseId: string, seconds: number) => {
    setLengths((current) => {
      const next = { ...current, [exerciseId]: seconds }
      try {
        localStorage.setItem(REST_LENGTHS_KEY, JSON.stringify(next))
      } catch {
        // Storage refused (private browsing): the choice still lasts for this visit.
      }
      return next
    })
  }, [])
  /** The remembered rest for an exercise, or `fallback` (the routine's, or the default). */
  const lengthFor = useCallback(
    (exerciseId: string, fallback: number) => lengths[exerciseId] ?? fallback,
    [lengths],
  )
  return { lengthFor, remember }
}
