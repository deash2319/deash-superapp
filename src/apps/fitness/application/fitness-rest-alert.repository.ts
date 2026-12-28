import type { RestAlert } from '../domain/fitness-rest-alert.entity'

/** The signed-in person's rest alert: one pending at a time (RLS keeps it private). */
export type RestAlertRepository = {
  /** Cancels any pending alert of the person and adds this one. */
  replace: (alert: RestAlert) => Promise<void>
  /** Cancels the person's pending alert, if any (soft delete). */
  cancel: (personId: string) => Promise<void>
}

/** Every pending alert, for the scheduled sender (service role, ADR-0010). */
export type RestAlertQueue = {
  /** Pending alerts due at or before `now` and after `since`. */
  listDue: (since: Date, now: Date) => Promise<RestAlert[]>
  /** Marks the alert sent, only if it was not yet; true when this call made the mark. */
  claim: (id: string, at: Date) => Promise<boolean>
}

/** Sends a message to a person's phones that allowed Fitness notifications. */
export type RestAlertNotifier = (
  personId: string,
  message: { title: string; body: string; url: string; tag: string },
) => Promise<{ sent: number; gone: number; failed: number }>
