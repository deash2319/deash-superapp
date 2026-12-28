import type {
  CardReminderRepository,
  ReminderHousehold,
  ReminderSend,
} from './money-card-reminder.repository'

const keyOf = ({ userId, cardId, kind, period, round }: ReminderSend) =>
  [userId, cardId, kind, period, round].join('|')

/** Households and sends in memory, for the sender's tests. `sent` lists what was claimed. */
export const createMemoryCardReminderRepository = (
  households: readonly ReminderHousehold[] = [],
  timeZones: ReadonlyMap<string, string> = new Map(),
) => {
  const claimed = new Map<string, ReminderSend>()
  const repository: CardReminderRepository = {
    listTimeZones: async () => new Map(timeZones),
    listHouseholds: async () => [...households],
    claim: async (send) => {
      // Like the database's unique index: one live send per person, check and round.
      if (claimed.has(keyOf(send))) return false
      claimed.set(keyOf(send), send)
      return true
    },
    release: async (send) => {
      claimed.delete(keyOf(send))
    },
  }
  return { repository, sent: () => [...claimed.values()] }
}
