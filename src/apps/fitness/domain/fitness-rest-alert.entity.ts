/** Rest lengths offered as one-tap chips on the rest timer, in seconds. */
export const REST_PRESETS = [60, 90, 120, 180] as const

/** A push asked for when a rest ends. One per person is pending at a time. */
export type RestAlert = {
  id: string
  personId: string
  workoutId: string
  exerciseName: string
  dueAt: Date
}

/** How late an alert may still go out; later than this, the person is most likely lifting. */
export const REST_ALERT_LATE_MS = 2 * 60 * 1000

/** Longest rest an alert can be asked for, so a mistyped time never buzzes hours later. */
export const REST_ALERT_MAX_MS = 15 * 60 * 1000

/** True when the alert should go out now: its rest is over, and not by too much. */
export const isRestAlertDue = (alert: Pick<RestAlert, 'dueAt'>, now: Date) =>
  alert.dueAt <= now && now.getTime() - alert.dueAt.getTime() < REST_ALERT_LATE_MS

/** The notification: short enough for a lock screen, and it opens Today. */
export const restAlertMessage = (exerciseName: string) => ({
  title: 'Rest over',
  body: `Time for your next set of ${exerciseName}.`,
  url: '/fitness',
  // One tag, so a new alert replaces an old one still on the lock screen.
  tag: 'fitness-rest',
})

/** The test notification sent from Me, so the person can check alerts reach this phone. */
export const REST_TEST_MESSAGE = {
  title: 'Rest alerts are on',
  body: 'You will get one like this when a rest between sets ends.',
  url: '/fitness/me',
  tag: 'fitness-rest-test',
}
