/** Calls allowed per task in one window; well under Google's free-tier limits per minute. */
export const AI_CALLS_PER_WINDOW = 10
export const AI_WINDOW_MS = 60_000

/**
 * Counts recent calls per task so a stuck button or a loop cannot spend the day's free quota.
 * It lives in server memory, so each running server instance counts on its own: a guard, not
 * an exact limit.
 */
export const createRateGuard = (limit = AI_CALLS_PER_WINDOW, windowMs = AI_WINDOW_MS) => {
  const calls = new Map<string, number[]>()
  return {
    /** Records a call and returns true, or returns the seconds to wait when the task is over its limit. */
    take: (task: string, now = Date.now()): true | { retryAfterSeconds: number } => {
      const recent = (calls.get(task) ?? []).filter((at) => now - at < windowMs)
      const oldest = recent[0]
      if (recent.length >= limit && oldest !== undefined) {
        calls.set(task, recent)
        return { retryAfterSeconds: Math.ceil((oldest + windowMs - now) / 1000) }
      }
      calls.set(task, [...recent, now])
      return true
    },
  }
}
