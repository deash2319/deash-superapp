const PARTS = ['year', 'month', 'day', 'hour', 'minute', 'second'] as const

/**
 * The wall-clock time a phone in `timeZone` shows at `at`, as `YYYY-MM-DDTHH:mm:ss` with no zone.
 * The server runs in another zone, so it uses this to know the phone's "today" (ADR-0015).
 */
export const wallClockIn = (timeZone: string, at: Date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at)
  const [year, month, day, hour, minute, second] = PARTS.map(
    (type) => parts.find((part) => part.type === type)?.value ?? '00',
  )
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`
}
