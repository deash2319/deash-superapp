import type {
  SummaryHousehold,
  SummaryRepository,
  SummarySend,
} from './calendar-summary.repository'

const sendKey = (send: SummarySend) => `${send.userId}|${send.kind}|${send.forDate}`

/** The summary sender's data in memory, for tests (ADR-0007). */
export const createMemorySummaryRepository = (
  households: readonly SummaryHousehold[] = [],
  timeZones: Readonly<Record<string, string>> = {},
) => {
  const sends = new Map<string, SummarySend>()
  const repository: SummaryRepository = {
    listTimeZones: async () => new Map(Object.entries(timeZones)),
    // Memory keeps no dates on households, so it hands back all of them; the use case filters.
    listHouseholds: async () => households.map((household) => ({ ...household })),
    claim: async (send) => {
      const key = sendKey(send)
      if (sends.has(key)) return false
      sends.set(key, send)
      return true
    },
    release: async (send) => {
      sends.delete(sendKey(send))
    },
  }
  return { ...repository, sent: () => [...sends.values()] }
}
