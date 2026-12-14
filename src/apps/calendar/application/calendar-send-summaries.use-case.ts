import { summaryDayKeys, summaryItems, summaryMessage } from '../domain/calendar-summary.entity'
import type { SummaryKind } from '../domain/calendar.constants'
import type { SummaryNotifier, SummaryRepository } from './calendar-summary.repository'

type SendSummariesDeps = {
  summaries: SummaryRepository
  notify: SummaryNotifier
  timeZone: string
}

/** What one run did: households read, how many had nothing on, people sent to, phones reached. */
export type SummaryRun = { households: number; empty: number; sent: number; phones: number }

/**
 * Sends one summary to every member of every household: today's plans, or the next 7 days.
 * A household with nothing on gets no message. Each send is recorded before it goes, so a
 * person gets each summary at most once a day, even if two runs overlap or the job is retried.
 */
export const sendSummaries =
  ({ summaries, notify, timeZone }: SendSummariesDeps) =>
  async (kind: SummaryKind, now: Date): Promise<SummaryRun> => {
    const days = summaryDayKeys(kind, now, timeZone)
    const forDate = summaryDayKeys('today', now, timeZone)[0] ?? ''
    const run: SummaryRun = { households: 0, empty: 0, sent: 0, phones: 0 }
    const households = await summaries.listHouseholds(days[0] ?? forDate, days.at(-1) ?? forDate)
    for (const household of households) {
      run.households += 1
      const message = summaryMessage(
        kind,
        summaryItems(household.events, household.badges, days, timeZone),
      )
      if (!message) {
        run.empty += 1
        continue
      }
      for (const userId of household.memberIds) {
        if (!(await summaries.claim({ householdId: household.id, userId, kind, forDate }))) continue
        const tally = await notify(userId, message)
        run.sent += 1
        run.phones += tally.sent
      }
    }
    return run
  }
