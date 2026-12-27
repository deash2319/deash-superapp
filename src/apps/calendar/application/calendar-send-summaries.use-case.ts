import { summaryDayKeys, summaryItems, summaryMessage } from '../domain/calendar-summary.entity'
import type { SummaryKind } from '../domain/calendar.constants'
import type { SummaryNotifier, SummaryRepository, SummarySend } from './calendar-summary.repository'

type SummaryMessage = NonNullable<ReturnType<typeof summaryMessage>>

type SendSummariesDeps = {
  summaries: SummaryRepository
  notify: SummaryNotifier
  timeZone: string
  /** Told about each failure, which the run carries on past. */
  onError?: (error: unknown) => void
}

/**
 * What one run did: households read, how many had nothing on, people sent to, phones reached, and
 * people or households it could not send to.
 */
export type SummaryRun = {
  households: number
  empty: number
  sent: number
  phones: number
  failed: number
}

/**
 * Sends one summary to every member of every household: today's plans, or the next 7 days.
 * A household with nothing on gets no message. Each send is recorded before it goes, so a
 * person gets each summary at most once a day, even if two runs overlap or the job is retried.
 * A failure stops only that person: it is counted, and a later run can try them again.
 */
export const sendSummaries =
  ({ summaries, notify, timeZone, onError }: SendSummariesDeps) =>
  async (kind: SummaryKind, now: Date): Promise<SummaryRun> => {
    const days = summaryDayKeys(kind, now, timeZone)
    const forDate = summaryDayKeys('today', now, timeZone)[0] ?? ''
    const run: SummaryRun = { households: 0, empty: 0, sent: 0, phones: 0, failed: 0 }
    const failed = (error: unknown) => {
      run.failed += 1
      onError?.(error)
    }
    const sendTo = async (send: SummarySend, message: SummaryMessage) => {
      if (!(await summaries.claim(send))) return
      try {
        const tally = await notify(send.userId, message)
        run.sent += 1
        run.phones += tally.sent
      } catch (error) {
        await summaries.release(send)
        throw error
      }
    }
    const households = await summaries.listHouseholds(days[0] ?? forDate, days.at(-1) ?? forDate)
    for (const household of households) {
      run.households += 1
      try {
        const message = summaryMessage(
          kind,
          summaryItems(household.events, household.badges, days, timeZone),
        )
        if (!message) {
          run.empty += 1
          continue
        }
        for (const userId of household.memberIds) {
          const send = { householdId: household.id, userId, kind, forDate }
          await sendTo(send, message).catch(failed)
        }
      } catch (error) {
        failed(error)
      }
    }
    return run
  }
