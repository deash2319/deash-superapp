import { useCallback, useRef, useState } from 'react'

/**
 * Lets one save run at a time, so tapping Save twice on a slow connection saves once. Wrap the
 * save in `once`, and turn its button off while `isBusy`. A second call while the first is still
 * running does nothing and gives `undefined`; the ref catches one made before the button could
 * be drawn as off.
 */
export const useOneAtATime = () => {
  const isRunning = useRef(false)
  const [isBusy, setIsBusy] = useState(false)
  const once = useCallback(async <T>(save: () => Promise<T>): Promise<T | undefined> => {
    if (isRunning.current) return undefined
    isRunning.current = true
    setIsBusy(true)
    try {
      return await save()
    } finally {
      isRunning.current = false
      setIsBusy(false)
    }
  }, [])
  return { isBusy, once }
}
