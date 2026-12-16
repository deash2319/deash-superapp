import { REST_ALERT_LATE_MS, restAlertMessage } from '../domain/fitness-rest-alert.entity'
import type { RestAlertNotifier, RestAlertQueue } from './fitness-rest-alert.repository'

type SendRestAlertsDeps = { alerts: RestAlertQueue; notify: RestAlertNotifier }

export type RestAlertRun = { due: number; sent: number; phones: number }

/**
 * Sends every rest alert due now. Each is claimed in the database first, so it goes at most
 * once even if two runs overlap; a failed push is not retried, as a late buzz is worse than none.
 */
export const sendRestAlerts =
  ({ alerts, notify }: SendRestAlertsDeps) =>
  async (now: Date): Promise<RestAlertRun> => {
    const since = new Date(now.getTime() - REST_ALERT_LATE_MS)
    const run: RestAlertRun = { due: 0, sent: 0, phones: 0 }
    for (const alert of await alerts.listDue(since, now)) {
      run.due += 1
      if (!(await alerts.claim(alert.id, now))) continue
      const tally = await notify(alert.personId, restAlertMessage(alert.exerciseName))
      run.sent += 1
      run.phones += tally.sent
    }
    return run
  }
