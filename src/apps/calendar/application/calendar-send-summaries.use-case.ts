import {
  dueSummaryKinds,
  summaryDayKeys,
  summaryItems,
  summaryMessage,
} from '../domain/calendar-summary.entity'
import type { SummaryKind } from '../domain/calendar.constants'
import type { SummaryNotifier, SummaryRepository, SummarySend } from './calendar-summary.repository'

type SummaryMessage = NonNullable<ReturnType<typeof summaryMessage>>

type SendSummariesDeps = {
  summaries: SummaryRepository
  notify: SummaryNotifier
  /** The clock for people whose phone has not saved a time zone yet. */
  defaultTimeZone: string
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
 * Sends the summaries it is time for: today's plans at 7:30 AM and the next 7 days at 9 PM, on
 * each person's own clock. A household with nothing on gets no message. Each send is recorded
 * before it goes, so a person gets each summary at most once a day, even if two runs overlap or
 * the job is retried. A failure stops only that person: it is counted, and a later run can try
 * them again.
 */
export const sendSummaries =
  ({ summaries, notify, defaultTimeZone, onError }: SendSummariesDeps) =>
  async (kinds: readonly SummaryKind[], now: Date): Promise<SummaryRun> => {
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

    const timeZones = await summaries.listTimeZones()
    const timeZoneOf = (userId: string) => timeZones.get(userId) ?? defaultTimeZone

    const sendIn = async (timeZone: string, kind: SummaryKind) => {
      const days = summaryDayKeys(kind, now, timeZone)
      const forDate = summaryDayKeys('today', now, timeZone)[0] ?? ''
      const households = await summaries.listHouseholds(
        days[0] ?? forDate,
        days.at(-1) ?? forDate,
        timeZone,
      )
      for (const household of households) {
        const userIds = household.memberIds.filter((userId) => timeZoneOf(userId) === timeZone)
        if (userIds.length === 0) continue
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
          for (const userId of userIds) {
            const send = { householdId: household.id, userId, kind, forDate }
            await sendTo(send, message).catch(failed)
          }
        } catch (error) {
          failed(error)
        }
      }
    }

    // Most half hours nobody is due, and then no calendar is read.
    for (const timeZone of new Set([defaultTimeZone, ...timeZones.values()])) {
      const due = dueSummaryKinds(now, timeZone).filter((kind) => kinds.includes(kind))
      for (const kind of due) await sendIn(timeZone, kind).catch(failed)
    }
    return run
  }
