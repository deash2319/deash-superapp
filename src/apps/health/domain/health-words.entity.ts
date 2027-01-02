import { weekdayName, weekdayOf, weekOf, addDays, type DayKey } from './health-day.entity'
import {
  finishedDays,
  loggedOn,
  netOf,
  paceOf,
  runningTotal,
  type Ledger,
  type Pace,
} from './health-log.entity'

/** 1,240, without a sign. */
export const amount = (kcal: number) => Math.abs(Math.round(kcal)).toLocaleString('en-SG')

export const underOrOver = (kcal: number) => (kcal > 0 ? 'over' : 'under')

/** "830 under", "120 over", or "on target". */
export const against = (kcal: number) =>
  Math.round(kcal) === 0 ? 'on target' : `${amount(kcal)} ${underOrOver(kcal)}`

/** "100 under a day", or "on target". */
export const againstADay = (kcal: number) =>
  Math.round(kcal) === 0 ? 'on target' : `${against(kcal)} a day`

/** "100 under a day, 3 of 7 days": fair between weeks with more and fewer days counted. */
export const paceWords = ({ average, counted, of }: Pace) =>
  `${counted > 0 ? `${againstADay(average)}, ` : ''}${counted} of ${of} days`

/** "−340", "+120" or "0". */
export const signed = (kcal: number) => `${kcal > 0 ? '+' : kcal < 0 ? '−' : ''}${amount(kcal)}`

/**
 * This week in a few plain sentences, written by the app from the numbers. It says what happened
 * and never praises a bigger number.
 */
export const weekRecap = (ledger: Ledger) => {
  const counted = runningTotal(ledger, weekOf(ledger.today)).filter(({ net }) => net !== null)
  if (counted.length === 0) {
    const last = paceOf(ledger, weekOf(addDays(ledger.today, -7)))
    const before = last.counted > 0 ? `Last week was ${paceWords(last)}. ` : ''
    return `${before}Nothing is counted this week yet: a day joins once it is over.`
  }
  const total = counted.at(-1)?.total ?? 0
  const burnt = counted.reduce((sum, { day }) => sum + loggedOn(ledger, day).burnt, 0)
  const furthest = counted.reduce((a, b) => (Math.abs(b.net ?? 0) > Math.abs(a.net ?? 0) ? b : a))
  const food = `Food came to ${against(total + burnt)}`
  const training =
    burnt > 0 ? ` and exercise took off ${amount(burnt)}, so you are ${against(total)}` : ''
  const moved = counted.length > 1 ? ` ${weekdayName(furthest.day)} moved it most.` : ''
  return `${food}${training}.${moved}`
}

/** Fewer days than this, and a pattern would be a guess. */
const DAYS_FOR_PATTERNS = 14

/** A longer stretch in a few plain sentences. */
export const rangeRecap = (ledger: Ledger, days: readonly DayKey[]) => {
  const nets = finishedDays(ledger, days).flatMap((day) => {
    const net = netOf(ledger, day)
    return net === null ? [] : [{ day, net }]
  })
  if (nets.length < DAYS_FOR_PATTERNS) {
    return 'There are only a few days so far, so patterns would be guesses.'
  }
  const averages = Array.from({ length: 7 }, (_, weekday) => {
    const same = nets.filter(({ day }) => weekdayOf(day) === weekday)
    return same.length > 0 ? same.reduce((sum, { net }) => sum + net, 0) / same.length : -Infinity
  })
  const highest = averages.indexOf(Math.max(...averages))
  const name = weekdayName(nets.find(({ day }) => weekdayOf(day) === highest)?.day ?? ledger.today)
  const over = nets.filter(({ net }) => net > 0).length
  const total = nets.reduce((sum, { net }) => sum + net, 0)
  const average = Math.round((averages[highest] ?? 0) / 10) * 10
  return `${name}s run highest, at about ${against(average)} on average. ${over} of ${nets.length} days went over target, and the total is ${against(total)}.`
}
